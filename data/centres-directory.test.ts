import { describe, expect, it } from "vitest";
import { MAHARASHTRA_DISTRICTS } from "./assistance-centres";
import {
  ASSISTANCE_CENTRES, DISTRICT_COORDS, findDistrictInText, findNearbyCentres,
  nearestDistrictFromCoords, toChatPlaces,
} from "./centres-directory";

describe("government & affiliated centres directory", () => {
  it("covers all 36 Maharashtra districts with valid coordinates and centres", () => {
    expect(MAHARASHTRA_DISTRICTS.length).toBe(36);
    for (const dist of MAHARASHTRA_DISTRICTS) {
      expect(DISTRICT_COORDS[dist.id]).toBeDefined();
      const centres = findNearbyCentres({ districtId: dist.id });
      expect(centres.length).toBeGreaterThanOrEqual(6);
      expect(centres[0].osmEmbedUrl).toContain("openstreetmap.org/export/embed.html");
      expect(centres[0].directionsUrl).toContain("google.com/maps/dir");
    }
    expect(ASSISTANCE_CENTRES.length).toBeGreaterThanOrEqual(MAHARASHTRA_DISTRICTS.length * 6);
  });

  it("detects districts in English, Hindi, and Marathi text and resolves GPS coordinates", () => {
    expect(findDistrictInText("Where can I file PM Kisan near Wardha?")?.id).toBe("wardha");
    expect(findDistrictInText("Locate nearby government centres in Nashik to apply for schemes")?.id).toBe("nashik");
    expect(findDistrictInText("नागपुर में नजदीकी सरकारी केंद्र कहाँ है?")?.id).toBe("nagpur");
    expect(findDistrictInText("पुणे मधील जवळचे सेतू केंद्र सांगा")?.id).toBe("pune");
    expect(nearestDistrictFromCoords(21.15, 79.08).id).toBe("nagpur");
  });

  it("serializes compact ChatPlace cards for chat responses", () => {
    const centres = findNearbyCentres({ districtId: "pune", schemeCategory: "farming", limit: 4 });
    const places = toChatPlaces(centres, "en");
    expect(places.length).toBe(4);
    expect(places.every((p) => Boolean(p.phone))).toBe(true);
    expect(places.some((p) => p.affiliation === "government")).toBe(true);
    expect(places.some((p) => p.affiliation === "affiliated")).toBe(true);
  });
});
