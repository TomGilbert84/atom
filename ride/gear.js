// The Atom's own Bluetooth service, used for its gear and shifter buttons.
export const WB_SERVICE = 'b4cc1223-bc02-4cae-adb9-1217ad2860d1';
export const WB_NOTIFY = 'b4cc1224-bc02-4cae-adb9-1217ad2860d1';

// Frames are [sequence, model, command, value...]. Command 0xB6 carries the gear.
export function parseGear(dv) {
  if (dv.byteLength < 4 || dv.getUint8(2) !== 0xb6) return null;
  return dv.getUint8(3) || null;
}
