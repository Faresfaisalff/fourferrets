const mongoose = require('mongoose');

// What one department (role) may do with contracts. Set by the Admin in the Staff tab.
// A department with no saved document uses the defaults in lib/permissions.js.
const RolePermissionSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, unique: true },
    contracts: {
      read: { type: Boolean, default: false },
      add: { type: Boolean, default: false },
      edit: { type: String, enum: ['none', 'own', 'all'], default: 'none' },
      sections: { type: [String], default: [] }, // which parts of a contract they can read
      // Extra powers
      import: { type: Boolean, default: false },
      export: { type: Boolean, default: false },
      link: { type: Boolean, default: false },
      summary: { type: Boolean, default: false },
      reserve: { type: Boolean, default: false }, // book trips for clients
      discount: { type: Boolean, default: false }, // ask the Admin for a discount on a booking's extras
      payment: { type: Boolean, default: false }, // record what the client paid towards a booking's extras
      reports: { type: Boolean, default: false }, // open the Reports tab
      hajj: { type: Boolean, default: false } // manage Hajj applications
    },
    updatedBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('RolePermission', RolePermissionSchema);
