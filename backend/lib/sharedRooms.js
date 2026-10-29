// One-person contracts booked alone go into a shared room on the trip (men or women):
// the first room with a free bed, or a new room when they are all full.
const Room = require('../models/Room');
const Setting = require('../models/Setting');

const SIZE_KEY = 'sharedRoomSize';
const DEFAULT_SIZE = 4;

async function roomSize() {
  const doc = await Setting.findOne({ key: SIZE_KEY }).lean();
  const n = Number(doc && doc.value);
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : DEFAULT_SIZE;
}

/** Men/women from an Egyptian national ID (14 digits; the 13th is odd for men, even for women). */
function genderFromId(idNumber) {
  const d = String(idNumber || '').replace(/\D/g, '');
  if (d.length !== 14 || !/^[23]/.test(d)) return null;
  return Number(d[12]) % 2 === 1 ? 'men' : 'women';
}

/** Does this booking go into a shared room? (a one-person contract, one traveller, not a gift guest's own room) */
const needsSharedRoom = (contract, travelers) => contract.pax === 1 && (travelers || []).length === 1;

/**
 * Put the booking's traveller in a shared room on the trip. Returns the room.
 * member: { contractNo, clientName, reservationId, addedBy }
 */
async function placeInSharedRoom({ schedule, gender, member, hotelNames }) {
  const add = { $push: { members: member } };
  // a room with a free bed (lowest number first)
  const room = await Room.findOneAndUpdate(
    { scheduleId: schedule._id, gender, 'members.contractNo': { $ne: member.contractNo }, $expr: { $lt: [{ $size: '$members' }, '$capacity'] } },
    add, { new: true, sort: { number: 1 } }
  ).lean();
  if (room) return room;
  // all full (or none yet): a new room with them in it
  const capacity = await roomSize();
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await Room.findOne({ scheduleId: schedule._id }).sort({ number: -1 }).select('number').lean();
    try {
      const created = await Room.create({
        scheduleId: schedule._id, destination: (schedule.destination && (schedule.destination.en || schedule.destination.ar)) || 'Trip',
        start: schedule.start, end: schedule.end, number: (last ? last.number : 0) + 1, gender, capacity,
        hotelNames: hotelNames && ((hotelNames.makkah || []).length || (hotelNames.madinah || []).length) ? hotelNames : undefined,
        members: [member], createdBy: member.addedBy
      });
      return created.toObject();
    } catch (e) { if (e.code !== 11000) throw e; } // two rooms made at once: try the next number
  }
  throw new Error('Could not make a new room. Try again.');
}

module.exports = { SIZE_KEY, DEFAULT_SIZE, roomSize, genderFromId, needsSharedRoom, placeInSharedRoom };
