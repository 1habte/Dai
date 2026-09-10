// The published @types/open-location-code package declares encode/shorten
// as static members, which doesn't match the actual library (verified
// directly: they're instance methods on OpenLocationCode) — this replaces
// it with a minimal declaration matching the real runtime API instead.
declare module "open-location-code" {
  export class OpenLocationCode {
    encode(latitude: number, longitude: number, codeLength?: number): string;
    decode(code: string): {
      latitudeLo: number;
      longitudeLo: number;
      latitudeHi: number;
      longitudeHi: number;
      latitudeCenter: number;
      longitudeCenter: number;
      codeLength: number;
    };
    shorten(code: string, latitude: number, longitude: number): string;
    recoverNearest(shortCode: string, referenceLatitude: number, referenceLongitude: number): string;
    isValid(code: string): boolean;
    isShort(code: string): boolean;
    isFull(code: string): boolean;
  }
}
