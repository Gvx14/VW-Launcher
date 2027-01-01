export type Language = "th" | "en";

export interface Copy {
  navHome: string;
  navSystem: string;
  themeToggle: string;
  pages: string;
  minimize: string;
  fullscreen: string;
  exitFullscreen: string;
  close: string;
  closeDialog: string;
  switchToEnglish: string;
  switchToThai: string;
  play: string;
  joinLabel: string;
  offlineLabel: string;
  startingLabel: string;
  notListedLabel: string;
  bandsTitle: string;
  bandUnit: string;
  bandNight: string;
  bandMorning: string;
  bandAfternoon: string;
  bandEvening: string;
  playing: string;
  online: string;
  starting: string;
  startingHint: string;
  notListed: string;
  notListedHint: string;
  offline: string;
  checkFailed: string;
  offlineHint: string;
  checkFailedHint: string;
  players: string;
  capacity: string;
  seatsLeft: string;
  seatLeft: string;
  resources: string;
  joinCode: string;
  joinCodeHint: string;
  copyJoinCode: string;
  build: string;
  host: string;
  executable: string;
  gamePath: string;
  fivemPath: string;
  edition: string;
  files: string;
  filesHint: string;
  check: string;
  checking: string;
  allGood: string;
  missing: string;
  changed: string;
  notChecked: string;
  staleManifest: string;
  manifestRefresh: string;
  manifestRefreshing: string;
  manifestUpdated: string;
  manifestCurrent: string;
  manifestFailed: string;
  systemTitle: string;
  systemHint: string;
  tabFiles: string;
  tabMods: string;
  tabReshade: string;
  tabLog: string;
  tabRepair: string;
  pathsTitle: string;
  statusUrl: string;
  pathsHint: string;
  reportTitle: string;
  logTitle: string;
  logHint: string;
  noLog: string;
  diagnosis: string;
  noFindings: string;
  issues: string;
  lines: string;
  refresh: string;
  modsTitle: string;
  modsBody: string;
  reshadeTitle: string;
  reshadeBody: string;
  repairTitle: string;
  repairBody: string;
  gameFilesSection: string;
  gameRepairCheckFirst: string;
  gameRepairBackup: string;
  gameRepairBackingUp: string;
  gameRepairStart: string;
  gameRepairStarting: string;
  gameRepairAfterBackup: string;
  gameRepairStarted: string;
  gameRepairStepsTitle: string;
  gameRepairStep1: string;
  gameRepairStep2: string;
  gameRepairStep3: string;
  gameRepairStep4: string;
  gameRepairStep5: string;
  gameRepairReinstallHint: string;
  gameRepairOpenSite: string;
  gameRepairGtaNote: string;
  cacheRepairTitle: string;
  cacheRepairBody: string;
  repairIdleTitle: string;
  repairIdleBody: string;
  repairPlan: string;
  repairPlanning: string;
  repairClean: string;
  repairApply: string;
  repairApplying: string;
  repairConfirmTitle: string;
  repairConfirmBody: string;
  confirm: string;
  cancel: string;
  backupDir: string;
  moved: string;
  movedOne: string;
  clearCache: string;
  moveFile: string;
  repairDone: string;
  retry: string;
  copyPath: string;
  copied: string;
  browse: string;
  openFolder: string;
  errSetPath: string;
  errFolderMissing: string;
  statusJustNow: string;
  statusAgo: string;
  refreshStatus: string;
  openFivemFolder: string;
  modsOpenFolder: string;
  reshadeGuide: string;
  reshadeGuideHint: string;
  errOpenFolder: string;
  errOpenUrl: string;
  joinedHint: string;
  preflightTitle: string;
  preflightProblems: string;
  preflightStale: string;
  preflightManifestOlder: string;
  preflightRepair: string;
  preflightContinue: string;
  preflightFixSteps: string;
  preflightBackup: string;
  checkedOn: string;
  neverChecked: string;
  filesCheckedHint: string;
  repairStepsTitle: string;
  repairStep1: string;
  repairStep2: string;
  repairStep3: string;
  planActions: string;
  planMoves: string;
  planCaches: string;
  heatTitle: string;
  heatHint: string;
  heatActive: string;
  heatNow: string;
  heatEmpty: string;
  heatLess: string;
  heatMore: string;
  heatUnit: string;
  heatUnitOne: string;
  errPlay: string;
  errCheck: string;
  errManifest: string;
  errManifestChecksum: string;
  errManifestDigest: string;
  errInstallMissing: string;
  errNoLog: string;
  errNetwork: string;
  errOs: string;
  errSystem: string;
  errRepairPlan: string;
  errRepairApply: string;
  reportCopy: string;
  reportCopied: string;
  reportHeading: string;
  reportGenerated: string;
  reportServer: string;
  reportInstall: string;
  reportState: string;
  reportLines: string;
  reportLog: string;
  reportNone: string;
  updateCheck: string;
  updateChecking: string;
  updateUpToDate: string;
  updateAvailable: string;
  updateNow: string;
  updateDownloading: string;
  updateVerifying: string;
  updateInstalling: string;
  updateRestartHint: string;
  updateFailed: string;
  updateBlockedHint: string;
  updateCheckTitle: string;
  updateCheckHint: string;
  updateAlertBody: string;
  updateNotesTitle: string;
  updateLater: string;
  updateSkip: string;
  updateCheckError: string;
  updateRolledBack: string;
  updateExitCode: string;
  changelogTitle: string;
  setupTitle: string;
  setupHint: string;
  setupMissingHint: string;
  setupPathsTitle: string;
  setupTheme: string;
  setupLanguage: string;
  themeLight: string;
  themeDark: string;
  setupStart: string;
  setupSaving: string;
  rules: Record<string, string>;
}

export const dictionaries: Record<Language, Copy> = {
  th: {
    navHome: "หน้าแรก",
    navSystem: "ระบบ",
    themeToggle: "สลับธีม",
    pages: "หน้า",
    minimize: "ย่อหน้าต่าง",
    fullscreen: "เต็มจอ",
    exitFullscreen: "ออกจากเต็มจอ",
    close: "ปิดหน้าต่าง",
    closeDialog: "ปิด",
    switchToEnglish: "สลับเป็นภาษาอังกฤษ",
    switchToThai: "สลับเป็นภาษาไทย",
    play: "เข้าเซิร์ฟเวอร์",
    joinLabel: "Connect",
    offlineLabel: "Offline",
    startingLabel: "Starting...",
    notListedLabel: "Not listed",
    bandsTitle: "ช่วงเวลาที่คนเล่น",
    bandUnit: "คน·ชม.",
    bandNight: "กลางคืน",
    bandMorning: "เช้า",
    bandAfternoon: "บ่าย",
    bandEvening: "เย็น",
    playing: "Starting FiveM...",
    online: "ออนไลน์",
    starting: "กำลังเปิดเซิร์ฟเวอร์",
    startingHint:
      "เซิร์ฟเวอร์กำลังเปิด ยังไม่พร้อมเข้า ปุ่มจะเปิดเมื่อเซิร์ฟเวอร์พร้อม ระบบจะตรวจให้ทุก 5 วินาที",
    notListed: "ยังไม่ขึ้นในรายการ",
    notListedHint:
      "เซิร์ฟเวอร์ตอบแล้วแต่ยังไม่ขึ้นในรายการ cfx.re ปุ่มจะเปิดเมื่อเซิร์ฟเวอร์ขึ้นรายการ ระบบจะตรวจให้ทุก 5 วินาที",
    offline: "ออฟไลน์",
    checkFailed: "ตรวจไม่สำเร็จ",
    offlineHint:
      "เซิร์ฟเวอร์ยังไม่ตอบสนอง ปุ่มจะเปิดเมื่อเซิร์ฟเวอร์ออนไลน์ ระบบจะตรวจให้ทุก 5 วินาที",
    players: "ผู้เล่น",
    capacity: "ความจุเซิร์ฟเวอร์",
    seatsLeft: "ที่นั่งว่าง",
    seatLeft: "ที่นั่งว่าง",
    resources: "สคริปต์เซิร์ฟเวอร์",
    joinCode: "รหัสเข้าเซิร์ฟเวอร์",
    joinCodeHint: "เปิด FiveM แล้วพิมพ์รหัสนี้ในช่องเชื่อมต่อ เพื่อเข้าเซิร์ฟเวอร์เอง",
    copyJoinCode: "คัดลอกรหัสเข้าเซิร์ฟเวอร์",
    checkFailedHint:
      "ติดต่อเซิร์ฟเวอร์เพื่อตรวจสถานะไม่ได้ ระบบจะลองใหม่ทุก 5 วินาที",
    build: "เวอร์ชันเกม",
    host: "โฮสต์",
    executable: "ไฟล์ FiveM",
    gamePath: "โฟลเดอร์ GTA V",
    fivemPath: "โฟลเดอร์ FiveM",
    edition: "รุ่น FiveM",
    files: "ไฟล์เกม",
    filesHint: "เทียบไฟล์บนเครื่องกับรายการอ้างอิงของ launcher",
    check: "ตรวจไฟล์",
    checking: "กำลังตรวจ...",
    allGood: "ไฟล์ครบทุกตัว",
    missing: "ไฟล์หาย",
    changed: "ไฟล์ไม่ตรง",
    notChecked: "ยังไม่ได้ตรวจ",
    staleManifest: "Manifest ล้าสมัย: ทำจากเกม build {manifest} แต่เครื่องนี้เป็น build {game}",
    manifestRefresh: "อัปเดต manifest",
    manifestRefreshing: "กำลังอัปเดต manifest...",
    manifestUpdated: "อัปเดต manifest เป็น build {build} แล้ว",
    manifestCurrent: "manifest เป็นเวอร์ชันล่าสุดแล้ว",
    manifestFailed: "อัปเดต manifest ไม่สำเร็จ",
    systemTitle: "ระบบ",
    systemHint: "ไฟล์เกม Mods ReShade log และการซ่อม ทั้งหมดอยู่ในหน้านี้",
    tabFiles: "ไฟล์",
    tabMods: "Mods",
    tabReshade: "ReShade",
    tabLog: "Log",
    tabRepair: "ซ่อม",
    pathsTitle: "พาธที่ตรวจพบ",
    statusUrl: "URL สถานะ",
    pathsHint: "launcher เขียนไฟล์ได้เฉพาะโฟลเดอร์ FiveM และไม่แตะโฟลเดอร์เกม",
    reportTitle: "ผลตรวจไฟล์",
    logTitle: "Log ล่าสุด",
    logHint: "อ่าน log ของ FiveM แล้วสรุปสาเหตุที่รู้จัก",
    noLog: "ยังไม่พบ log ของ FiveM",
    diagnosis: "สาเหตุที่พบ",
    noFindings: "ไม่พบรูปแบบที่รู้จักใน log",
    issues: "สาเหตุ",
    lines: "บรรทัด",
    refresh: "อ่านใหม่",
    modsTitle: "ยังไม่มี Mods ในเครื่องนี้",
    modsBody: "วางไฟล์ Mods ไว้ในโฟลเดอร์ plugins แล้วเปิด launcher อีกครั้ง",
    reshadeTitle: "ยังไม่มี preset ของ ReShade",
    reshadeBody: "launcher แจกเฉพาะ preset ไม่แจกตัว ReShade",
    repairTitle: "ซ่อมไฟล์เกม",
    repairBody:
      "สำรองไฟล์ที่ไม่ตรง แล้วติดตั้ง FiveM ทับโฟลเดอร์นี้หรือให้ FiveM อัปเดต FiveM ไม่ดาวน์โหลดไฟล์ที่ขาดกลับมาเองตอนเปิดตามปกติ ไม่ลบถาวร และไม่แตะโฟลเดอร์ GTA V",
    gameFilesSection: "ไฟล์เกม",
    gameRepairCheckFirst: "กดตรวจไฟล์ก่อน เพื่อดูไฟล์ที่ขาดหรือไม่ตรง",
    gameRepairBackup: "สำรองไฟล์ที่ไม่ตรง",
    gameRepairBackingUp: "กำลังสำรอง...",
    gameRepairStart: "เปิด FiveM",
    gameRepairStarting: "กำลังเปิด FiveM...",
    gameRepairAfterBackup: "ขั้นต่อไป: ติดตั้ง FiveM ทับโฟลเดอร์นี้จาก fivem.net แล้วเปิด FiveM ให้อัปเดต",
    gameRepairStarted:
      "เปิด FiveM แล้ว ถ้ามีอัปเดตให้รอจนเสร็จ FiveM ไม่ดาวน์โหลดไฟล์ที่ขาดกลับมาเองตอนเปิดตามปกติ",
    gameRepairStepsTitle: "ขั้นตอนซ่อมไฟล์เกม",
    gameRepairStep1: "ปิด FiveM ให้สนิท",
    gameRepairStep2:
      "กดสำรองไฟล์ที่ไม่ตรง ไฟล์จะถูกย้ายไปโฟลเดอร์สำรอง ไฟล์ที่ขาดไม่ต้องสำรอง",
    gameRepairStep3:
      "เปิด fivem.net ดาวน์โหลดตัวติดตั้ง FiveM แล้วติดตั้งทับโฟลเดอร์นี้ โดยใช้โฟลเดอร์เดิม",
    gameRepairStep4:
      "เปิด FiveM รอให้อัปเดตเสร็จและถึงหน้าเมนู แล้วปิด FiveM",
    gameRepairStep5:
      "กดตรวจไฟล์อีกครั้ง ถ้ายังไม่ผ่าน ให้ตรวจความสมบูรณ์ของ GTA V ในเกม launcher",
    gameRepairReinstallHint:
      "FiveM ไม่ดาวน์โหลดไฟล์ที่ขาดกลับมาเองเมื่อเป็นเวอร์ชันล่าสุดอยู่แล้ว วิธีคืนไฟล์ทางการ: รันตัวติดตั้ง FiveM ทับโฟลเดอร์นี้ (fivem.net) หรือให้ FiveM อัปเดต แล้วกดตรวจไฟล์อีกครั้ง",
    gameRepairOpenSite: "เปิด fivem.net",
    gameRepairGtaNote:
      "launcher ไม่แตะโฟลเดอร์ GTA V: Steam → Properties → Installed Files → Verify integrity; Epic → Manage → Verify; Rockstar Launcher → Settings → Verify",
    cacheRepairTitle: "ซ่อม cache จาก log",
    cacheRepairBody:
      "ใช้เมื่อ log บอกว่ามี cache ค้างหรือไฟล์ดาวน์โหลดเสีย launcher จะย้ายไปสำรอง ไม่ลบ",
    repairIdleTitle: "ยังไม่มีแผนซ่อม",
    repairIdleBody: "กดตรวจแผนซ่อม เพื่อดูก่อนว่าจะย้ายไฟล์ใดไปโฟลเดอร์สำรอง",
    repairPlan: "ตรวจแผนซ่อม",
    repairPlanning: "กำลังตรวจ...",
    repairClean: "ไม่พบสิ่งที่ต้องซ่อม",
    repairApply: "ย้ายไฟล์ไปสำรอง",
    repairApplying: "กำลังซ่อม...",
    repairConfirmTitle: "ยืนยันการซ่อม",
    repairConfirmBody:
      "ไฟล์ที่เลือกจะถูกย้ายไปโฟลเดอร์สำรองด้านล่าง ไม่ถูกลบ ถ้าต้องการคืน ให้ย้ายไฟล์กลับจากโฟลเดอร์นี้",
    confirm: "ยืนยัน",
    cancel: "ยกเลิก",
    backupDir: "โฟลเดอร์สำรอง",
    moved: "ย้ายแล้ว {n} ไฟล์",
    movedOne: "ย้ายแล้ว 1 ไฟล์",
    clearCache: "ล้าง cache",
    moveFile: "ย้ายไฟล์",
    repairDone: "ซ่อมเสร็จแล้ว",
    retry: "ลองใหม่",
    copyPath: "คัดลอกพาธ",
    copied: "คัดลอกแล้ว",
    browse: "เลือกใหม่",
    openFolder: "เปิดโฟลเดอร์",
    errSetPath: "บันทึกตำแหน่งใหม่ไม่สำเร็จ",
    errFolderMissing: "ไม่พบโฟลเดอร์ที่เลือก",
    statusJustNow: "ตรวจเมื่อสักครู่",
    statusAgo: "ตรวจเมื่อ {n} วิที่แล้ว",
    refreshStatus: "ตรวจสถานะใหม่",
    openFivemFolder: "เปิดโฟลเดอร์ FiveM",
    modsOpenFolder: "เปิดโฟลเดอร์ Mods",
    reshadeGuide: "เปิดเว็บ ReShade",
    reshadeGuideHint:
      "ดาวน์โหลดและติดตั้ง ReShade เองจากเว็บทางการ launcher ไม่แจกไฟล์ ReShade",
    errOpenFolder: "เปิดโฟลเดอร์ไม่ได้ ตรวจว่าโฟลเดอร์นี้ยังอยู่",
    errOpenUrl: "เปิดลิงก์ไม่ได้ ลองอีกครั้ง",
    joinedHint: "เปิด FiveM แล้ว กำลังเชื่อมต่อเซิร์ฟเวอร์",
    preflightTitle: "ไฟล์เกมยังไม่พร้อม",
    preflightProblems:
      "พบไฟล์ขาด {missing} ไฟล์ และไฟล์ไม่ตรง {changed} ไฟล์ ถ้าเข้าเกมตอนนี้อาจเชื่อมต่อไม่สำเร็จ",
    preflightStale:
      "รายการอ้างอิงไฟล์ (manifest) ทำจากเกม build {manifest} แต่เครื่องนี้เป็น build {game} ควรอัปเดต manifest ก่อน",
    preflightManifestOlder:
      "manifest ล่าสุดจาก release ยังเป็น build {manifest} แต่เครื่องนี้เป็น build {game} จึงยังมี manifest ของ build นี้ไม่ได้ อัปเดต manifest แล้วไม่เปลี่ยนผลตรวจ กดเข้าเกมต่อหรือปิดได้เลย",
    preflightRepair: "ไปหน้าซ่อม",
    preflightContinue: "เข้าเกมต่อ",
    preflightFixSteps: "วิธีซ่อม",
    preflightBackup: "สำรองไฟล์ที่ไม่ตรง",
    repairStepsTitle: "ลำดับการซ่อม",
    repairStep1: "ปิด FiveM ให้สนิท",
    repairStep2: "ตรวจแผน แล้วกดย้ายไฟล์ไปโฟลเดอร์สำรอง",
    repairStep3: "เปิด FiveM แล้วเข้าเซิร์ฟเวอร์ใหม่",
    planActions: "รายการซ่อม",
    planMoves: "ไฟล์ที่จะย้าย",
    planCaches: "โฟลเดอร์ cache",
    heatTitle: "ผู้เล่นย้อนหลัง 7 วัน",
    heatHint: "ชั่วโมง × วัน · ค่าเฉลี่ยที่ launcher เห็น",
    heatActive: "ผู้เล่นที่ใช้งานอยู่",
    heatNow: "ตอนนี้",
    heatEmpty: "ยังไม่มีข้อมูล ระบบจะเริ่มเก็บเมื่อตรวจสถานะรอบถัดไป",
    heatLess: "น้อย",
    heatMore: "มาก",
    heatUnit: "คน",
    heatUnitOne: "คน",
    errPlay: "เปิด FiveM ไม่ได้ ปิดเกมแล้วลองอีกครั้ง",
    errCheck: "ตรวจไฟล์ไม่สำเร็จ ลองอีกครั้ง",
    errManifest: "ไม่พบรายการอ้างอิงไฟล์ (manifest) หรืออ่านไม่ได้ ลองอัปเดต manifest หรือติดตั้ง launcher ใหม่",
    errManifestChecksum: "ไฟล์ manifest ที่ดาวน์โหลดมาไม่ผ่านการตรวจ hash",
    errManifestDigest: "release ล่าสุดไม่มี hash ของ manifest ลองใหม่ภายหลัง",
    errInstallMissing: "ไม่พบโฟลเดอร์ FiveM ในเครื่องนี้",
    errNoLog: "ยังไม่พบ log ของ FiveM",
    errNetwork: "เชื่อมต่อเครือข่ายไม่สำเร็จ",
    errOs: "Windows ไม่ยอมรับคำสั่ง (รหัส {n})",
    errSystem: "เกิดข้อผิดพลาดของระบบ",
    errRepairPlan: "สร้างแผนซ่อมไม่สำเร็จ ลองอีกครั้ง",
    errRepairApply: "ซ่อมไม่สำเร็จ ไม่มีไฟล์ใดถูกย้าย ปิด FiveM แล้วลองอีกครั้ง",
    reportCopy: "คัดลอกรายงาน",
    reportCopied: "คัดลอกแล้ว",
    reportHeading: "VW Launcher — รายงานสรุป",
    reportGenerated: "สร้างเมื่อ",
    reportServer: "เซิร์ฟเวอร์",
    reportInstall: "การติดตั้ง",
    reportState: "สถานะ",
    reportLines: "บรรทัดที่ตรวจ",
    reportLog: "Log",
    reportNone: "ไม่มี",
    updateCheck: "ตรวจอัปเดต",
    updateChecking: "กำลังตรวจ...",
    updateUpToDate: "ใช้เวอร์ชันล่าสุดแล้ว",
    updateAvailable: "มีเวอร์ชันใหม่ {version}",
    updateNow: "อัปเดตตอนนี้",
    updateDownloading: "กำลังดาวน์โหลดอัปเดต...",
    updateVerifying: "กำลังตรวจสอบไฟล์อัปเดต...",
    updateInstalling: "กำลังติดตั้งอัปเดต...",
    updateRestartHint: "launcher จะปิดและเปิดใหม่เมื่อติดตั้งเสร็จ",
    updateFailed: "อัปเดตไม่สำเร็จ",
    updateBlockedHint: "มีอัปเดตใหม่ ต้องอัปเดตก่อนจึงจะเข้าเซิร์ฟเวอร์ได้",
    updateCheckTitle: "กำลังตรวจอัปเดต",
    updateCheckHint: "กำลังดูเวอร์ชันล่าสุดจาก GitHub",
    updateAlertBody:
      "มี launcher เวอร์ชันใหม่ ต้องอัปเดตก่อนจึงจะเข้าเซิร์ฟเวอร์ได้",
    updateNotesTitle: "มีอะไรใหม่",
    updateLater: "ไว้ก่อน",
    updateSkip: "ข้ามไปก่อน",
    updateCheckError: "ตรวจอัปเดตไม่สำเร็จ ลองใหม่อีกครั้งหรือข้ามไปก่อน",
    updateRolledBack:
      "ติดตั้งเวอร์ชัน {version} ไม่สำเร็จ launcher จึงกลับมาใช้เวอร์ชันเดิม ลองอัปเดตอีกครั้งได้",
    updateExitCode: "รหัสจากตัวติดตั้ง: {n}",
    changelogTitle: "อัปเดตเป็นเวอร์ชัน {version} แล้ว",
    setupTitle: "ตั้งค่าเริ่มต้น",
    setupHint: "ตรวจโฟลเดอร์อีกครั้ง แล้วเลือกธีมและภาษา หลังจากนั้นแอปจะเปิดหน้าแรก",
    setupMissingHint:
      "ยังไม่พบโฟลเดอร์ FiveM บนเครื่องนี้ กด Browse แล้วเลือกโฟลเดอร์ FiveM ที่มี FiveM.app อยู่ข้างใน",
    setupPathsTitle: "โฟลเดอร์เกม",
    setupTheme: "ธีม",
    setupLanguage: "ภาษา",
    themeLight: "สว่าง",
    themeDark: "มืด",
    setupStart: "เริ่มใช้งาน",
    setupSaving: "กำลังบันทึก...",
    checkedOn: "ตรวจล่าสุด",
    neverChecked: "ยังไม่เคยตรวจในเซสชันนี้",
    filesCheckedHint: "ตรวจหาไฟล์หายและไฟล์ที่ไม่ตรงกับรายการอ้างอิง",
    rules: {
      connect_failed: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
      resource_failed: "resource ของเซิร์ฟเวอร์เริ่มไม่สำเร็จ",
      script_error: "สคริปต์ในเซิร์ฟเวอร์เกิดข้อผิดพลาด",
      missing_asset: "ไฟล์ที่ดาวน์โหลดมาเสียหรือหาย",
      out_of_memory: "หน่วยความจำไม่พอ",
      gpu_device_lost: "การ์ดจอหยุดตอบสนอง",
      cache_lock: "ไฟล์ cache ถูกล็อกอยู่",
      reshade_blocked: "ReShade ถูกบล็อกหรือชนกับเกม",
    },
  },
  en: {
    navHome: "Home",
    navSystem: "System",
    themeToggle: "Toggle theme",
    pages: "Pages",
    minimize: "Minimize window",
    fullscreen: "Fullscreen",
    exitFullscreen: "Exit fullscreen",
    close: "Close window",
    closeDialog: "Close",
    switchToEnglish: "Switch to English",
    switchToThai: "Switch to Thai",
    play: "Join server",
    joinLabel: "Connect",
    offlineLabel: "Offline",
    startingLabel: "Starting...",
    notListedLabel: "Not listed",
    bandsTitle: "When people play",
    bandUnit: "player·hrs",
    bandNight: "Night",
    bandMorning: "Morning",
    bandAfternoon: "Afternoon",
    bandEvening: "Evening",
    playing: "Starting FiveM...",
    online: "Online",
    starting: "Starting",
    startingHint:
      "The server is starting and not ready yet. The button unlocks when it is ready; the launcher checks every 5 seconds.",
    notListed: "Not listed",
    notListedHint:
      "The server answers but is not listed on Cfx.re yet. The button unlocks when the server is listed; the launcher checks every 5 seconds.",
    offline: "Offline",
    checkFailed: "Check failed",
    offlineHint:
      "The server is not answering. The button unlocks when it comes online; the launcher checks every 5 seconds.",
    players: "Players",
    capacity: "Server capacity",
    seatsLeft: "seats left",
    seatLeft: "seat left",
    resources: "Server scripts",
    joinCode: "Join code",
    joinCodeHint: "Open FiveM and paste this code in the connect box to join by hand.",
    copyJoinCode: "Copy join code",
    checkFailedHint: "The launcher could not read the server status. It retries every 5 seconds.",
    build: "Game build",
    host: "Host",
    executable: "FiveM file",
    gamePath: "GTA V folder",
    fivemPath: "FiveM folder",
    edition: "FiveM edition",
    files: "Game files",
    filesHint: "Compare this machine against the reference list",
    check: "Check files",
    checking: "Checking...",
    allGood: "All files match",
    missing: "Missing",
    changed: "Changed",
    notChecked: "Not checked yet",
    staleManifest: "Manifest is out of date: built for game build {manifest}, this machine is build {game}",
    manifestRefresh: "Update manifest",
    manifestRefreshing: "Updating manifest...",
    manifestUpdated: "Manifest updated to build {build}",
    manifestCurrent: "Manifest is up to date",
    manifestFailed: "Could not update the manifest",
    systemTitle: "System",
    systemHint: "Game files, mods, ReShade, logs and repair live here.",
    tabFiles: "Files",
    tabMods: "Mods",
    tabReshade: "ReShade",
    tabLog: "Log",
    tabRepair: "Repair",
    pathsTitle: "Detected paths",
    statusUrl: "Status URL",
    pathsHint: "The launcher writes only inside the FiveM folder, never the game folder.",
    reportTitle: "File check",
    logTitle: "Newest log",
    logHint: "Read the FiveM log and list the patterns it knows.",
    noLog: "No FiveM log found yet",
    diagnosis: "Findings",
    noFindings: "No known pattern in the log",
    issues: "issues",
    lines: "lines",
    refresh: "Read again",
    modsTitle: "No mods on this machine yet",
    modsBody: "Put your mod files in the plugins folder, then open the launcher again.",
    reshadeTitle: "No ReShade preset yet",
    reshadeBody: "The launcher ships presets only, never ReShade itself.",
    repairTitle: "Repair game files",
    repairBody:
      "Back up mismatched files, then install FiveM over this folder or let FiveM update. FiveM does not fetch missing files on a normal launch. Nothing is deleted, and the GTA V folder is never touched.",
    gameFilesSection: "Game files",
    gameRepairCheckFirst: "Check files first to see missing or changed files.",
    gameRepairBackup: "Back up changed files",
    gameRepairBackingUp: "Backing up...",
    gameRepairStart: "Open FiveM",
    gameRepairStarting: "Starting FiveM...",
    gameRepairAfterBackup: "Next: install FiveM over this folder from fivem.net, then open FiveM and let it update.",
    gameRepairStarted:
      "FiveM is open. If it offers an update, let it finish. FiveM does not re-download missing files on a normal launch.",
    gameRepairStepsTitle: "How to repair game files",
    gameRepairStep1: "Close FiveM completely",
    gameRepairStep2:
      "Press Back up changed files. They move into the backup folder. Missing files need no backup.",
    gameRepairStep3:
      "Open fivem.net, download the FiveM installer, and install it over this folder. Keep the same folder.",
    gameRepairStep4:
      "Open FiveM. Wait until it finishes updating and reaches the menu, then close FiveM.",
    gameRepairStep5:
      "Press Check files again. If files still differ, verify GTA V in your game launcher.",
    gameRepairReinstallHint:
      "FiveM does not download missing files again when it is already up to date. To get official files back, run the FiveM installer over this folder (fivem.net) or let FiveM update, then check files again.",
    gameRepairOpenSite: "Open fivem.net",
    gameRepairGtaNote:
      "The launcher never touches the GTA V folder. Steam: Properties → Installed Files → Verify integrity; Epic: Manage → Verify; Rockstar Launcher: Settings → Verify.",
    cacheRepairTitle: "Cache repair from logs",
    cacheRepairBody:
      "Use when the log reports a stuck cache or broken download. Files move to backup, never deleted.",
    repairIdleTitle: "No repair plan yet",
    repairIdleBody: "Build a plan first to see which files would move into the backup folder.",
    repairPlan: "Build repair plan",
    repairPlanning: "Building...",
    repairClean: "Nothing to repair",
    repairApply: "Move files to backup",
    repairApplying: "Repairing...",
    repairConfirmTitle: "Confirm repair",
    repairConfirmBody:
      "The chosen files move into the backup folder below. Nothing is deleted. To undo, move the files back from that folder.",
    confirm: "Confirm",
    cancel: "Cancel",
    backupDir: "Backup folder",
    moved: "{n} files moved",
    movedOne: "1 file moved",
    clearCache: "Clear cache",
    moveFile: "Move file",
    repairDone: "Repair finished",
    retry: "Try again",
    copyPath: "Copy path",
    copied: "Copied",
    browse: "Browse",
    openFolder: "Open folder",
    errSetPath: "Could not save the new folder",
    errFolderMissing: "The chosen folder was not found",
    statusJustNow: "Checked just now",
    statusAgo: "Checked {n}s ago",
    refreshStatus: "Check status again",
    openFivemFolder: "Open FiveM folder",
    modsOpenFolder: "Open mods folder",
    reshadeGuide: "Open the ReShade site",
    reshadeGuideHint: "Download and install ReShade yourself from the official site; the launcher ships no ReShade files.",
    errOpenFolder: "The folder did not open. Check that it still exists.",
    errOpenUrl: "The link did not open. Try again.",
    joinedHint: "FiveM is open. Connecting to the server.",
    preflightTitle: "Game files need attention",
    preflightProblems:
      "Missing files: {missing}. Changed files: {changed}. Joining now may fail.",
    preflightStale:
      "The file reference list (manifest) was built for game build {manifest}, but this machine is build {game}. Update the manifest first.",
    preflightManifestOlder:
      "The newest manifest in the release is still build {manifest}, but this machine is build {game}, so no manifest for this build exists yet. Updating does not change the check. Press Connect anyway or close.",
    preflightRepair: "Open repair",
    preflightContinue: "Connect anyway",
    preflightFixSteps: "How to fix",
    preflightBackup: "Back up changed files",
    repairStepsTitle: "Repair order",
    repairStep1: "Close FiveM completely",
    repairStep2: "Check the plan, then move the files to the backup folder",
    repairStep3: "Open FiveM and join the server again",
    planActions: "Plan items",
    planMoves: "Files to move",
    planCaches: "Cache folders",
    heatTitle: "Players, last 7 days",
    heatHint: "Hour × day · average the launcher saw",
    heatActive: "Active players",
    heatNow: "Now",
    heatEmpty: "No samples yet. The launcher starts recording at the next status check.",
    heatLess: "Fewer",
    heatMore: "More",
    heatUnit: "players",
    heatUnitOne: "player",
    errPlay: "FiveM did not start. Close the game and try again.",
    errCheck: "The file check failed. Try again.",
    errManifest: "The file reference list (manifest) is missing or unreadable. Update the manifest or reinstall the launcher.",
    errManifestChecksum: "The downloaded manifest failed the hash check.",
    errManifestDigest: "The latest release has no manifest hash. Try again later.",
    errInstallMissing: "The FiveM folder is not found on this machine",
    errNoLog: "No FiveM log was found",
    errNetwork: "The network request failed",
    errOs: "Windows refused the command (code {n})",
    errSystem: "A system error occurred",
    errRepairPlan: "The repair plan could not be built. Try again.",
    errRepairApply: "The repair failed and no files moved. Close FiveM, then try again.",
    reportCopy: "Copy report",
    reportCopied: "Copied",
    reportHeading: "VW Launcher — summary report",
    reportGenerated: "Generated",
    reportServer: "Server",
    reportInstall: "Install",
    reportState: "State",
    reportLines: "Lines inspected",
    reportLog: "Log",
    reportNone: "None",
    updateCheck: "Check for updates",
    updateChecking: "Checking...",
    updateUpToDate: "Up to date",
    updateAvailable: "New version {version}",
    updateNow: "Update now",
    updateDownloading: "Downloading update...",
    updateVerifying: "Verifying update...",
    updateInstalling: "Installing update...",
    updateRestartHint: "The launcher will close and reopen when install finishes.",
    updateFailed: "Update failed",
    updateBlockedHint: "An update is available. Update first to join the server.",
    updateCheckTitle: "Checking for updates",
    updateCheckHint: "Reading the latest version from GitHub",
    updateAlertBody:
      "A newer launcher version is ready. Update first to join the server.",
    updateNotesTitle: "What's new",
    updateLater: "Later",
    updateSkip: "Skip for now",
    updateCheckError: "The update check failed. Try again or skip for now.",
    updateRolledBack:
      "Installing version {version} failed, so the launcher went back to its previous version. You can try the update again.",
    updateExitCode: "Installer exit code: {n}",
    changelogTitle: "Updated to version {version}",
    setupTitle: "First-time setup",
    setupHint: "Confirm the folders again, then pick a theme and language. The app opens Home after this.",
    setupMissingHint:
      "No FiveM folder found on this machine. Press Browse and choose the FiveM folder that holds FiveM.app.",
    setupPathsTitle: "Game folders",
    setupTheme: "Theme",
    setupLanguage: "Language",
    themeLight: "Light",
    themeDark: "Dark",
    setupStart: "Start",
    setupSaving: "Saving...",
    checkedOn: "Last check",
    neverChecked: "Not checked in this session yet",
    filesCheckedHint: "Find missing files and files that differ from the reference list.",
    rules: {
      connect_failed: "The server connection failed",
      resource_failed: "A server resource did not start",
      script_error: "A server script raised an error",
      missing_asset: "A downloaded asset is broken or missing",
      out_of_memory: "The game ran out of memory",
      gpu_device_lost: "The GPU stopped responding",
      cache_lock: "A cache file was locked",
      reshade_blocked: "ReShade was blocked or conflicted",
    },
  },
};
