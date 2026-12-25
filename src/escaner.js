/* Lector de códigos de barras (EAN/UPC) para móviles sin BarcodeDetector (iPhone).
   Usa ZXing (Apache 2.0). Se empaqueta en js/escaner.js con: npm run escaner */
import MultiFormatUPCEANReader from "@zxing/library/esm/core/oned/MultiFormatUPCEANReader";
import BinaryBitmap from "@zxing/library/esm/core/BinaryBitmap";
import HybridBinarizer from "@zxing/library/esm/core/common/HybridBinarizer";
import RGBLuminanceSource from "@zxing/library/esm/core/RGBLuminanceSource";
import DecodeHintType from "@zxing/library/esm/core/DecodeHintType";
import BarcodeFormat from "@zxing/library/esm/core/BarcodeFormat";
const pistas = new Map();
pistas.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
pistas.set(DecodeHintType.TRY_HARDER, true);
const lector = new MultiFormatUPCEANReader(pistas);
export function leer(lum, ancho, alto) {
  try { return lector.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, ancho, alto))), pistas).getText(); }
  catch (e) { return null; } finally { lector.reset(); }
}
