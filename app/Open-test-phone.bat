@echo off
title Four Ferrets - test phone
rem One click: starts the system (server), opens the virtual phone, puts the newest test app on it and opens it.
rem The test app (test-phone\four-ferrets-test.apk) talks to THIS computer (10.0.2.2 inside the virtual phone),
rem so new features work before the live site is updated. Never upload it to Google Play.
set ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe
set EMU=%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe
"%ADB%" start-server >nul 2>&1

echo.
echo  [1/4] The system (server)...
netstat -ano | findstr /r /c:":5000 .*LISTENING" >nul
if errorlevel 1 (
  start "Four Ferrets server - keep this window open" /min cmd /k "cd /d "%~dp0..\backend" && npm run dev"
  echo        started in a small window - keep it open.
) else (
  echo        already running.
)

echo  [2/4] The virtual phone...
tasklist /fi "imagename eq qemu-system-x86_64.exe" | findstr /i "qemu" >nul
if errorlevel 1 (
  start "" "%EMU%" -avd Medium_Phone_API_37.0 -memory 2048 -no-snapshot-save -no-boot-anim
  echo        opening - this takes 1 to 3 minutes...
) else (
  echo        already open.
)
"%ADB%" wait-for-device
:waitboot
set BOOT=
for /f %%b in ('"%ADB%" shell getprop sys.boot_completed 2^>nul') do set BOOT=%%b
if not "%BOOT%"=="1" (
  ping -n 4 127.0.0.1 >nul
  goto waitboot
)

echo  [3/4] Putting the newest app on the phone...
if exist "%~dp0test-phone\four-ferrets-test.apk" (
  "%ADB%" install -r "%~dp0test-phone\four-ferrets-test.apk" >nul 2>&1
  if errorlevel 1 (
    rem a copy signed differently is on the phone: replace it (the phone forgets the login)
    "%ADB%" uninstall net.fourferrets.app >nul 2>&1
    "%ADB%" install "%~dp0test-phone\four-ferrets-test.apk" >nul 2>&1
  )
  echo        done.
) else (
  echo        no test app found - the phone keeps the app it has.
)

echo  [4/4] Opening the Four Ferrets app...
set TRIES=0
:openapp
"%ADB%" shell monkey -p net.fourferrets.app -c android.intent.category.LAUNCHER 1 2>nul | findstr /c:"Events injected: 1" >nul
if errorlevel 1 (
  set /a TRIES+=1
  if %TRIES% LSS 10 (
    ping -n 4 127.0.0.1 >nul
    goto openapp
  )
  echo        Could not open the app. Tap the Four Ferrets icon on the phone.
) else (
  echo        open.
)
echo.
echo  Done. This window closes by itself.
ping -n 6 127.0.0.1 >nul
