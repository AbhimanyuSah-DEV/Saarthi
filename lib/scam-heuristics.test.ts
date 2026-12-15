import { describe, expect, it } from "vitest";
import { analyseScamText } from "./scam-heuristics";
import { analyseDomain, extractUrls, isOfficialHost, levenshtein, parseUrl } from "./scam-domains";

const codes = (text: string, channel?: Parameters<typeof analyseScamText>[0]["channel"]) => analyseScamText({ text, channel }).signals.map((s) => s.code);

describe("domain analysis", () => {
  it("accepts official suffixes and rejects look-alikes", () => {
    expect(isOfficialHost("pmkisan.gov.in")).toBe(true);
    expect(isOfficialHost("myscheme.gov.in")).toBe(true);
    expect(isOfficialHost("nsap.nic.in")).toBe(true);
    expect(isOfficialHost("pmkisan.gov.in.evil.com")).toBe(false);
    expect(isOfficialHost("evilgov.in")).toBe(false);
  });
  it("flags typosquatted and homoglyph domains", () => {
    expect(analyseDomain(parseUrl("https://pmkisan-gov.in")).flags).toContain("lookalike_domain");
    expect(analyseDomain(parseUrl("https://pmk1san.online")).flags).toContain("lookalike_domain");
    expect(analyseDomain(parseUrl("https://digilockr.com")).flags).toContain("lookalike_domain");
    expect(analyseDomain(parseUrl("https://pmkisan.gov.in.claim-now.com")).flags).toContain("embedded_official_domain");
    expect(analyseDomain(parseUrl("https://uidаi.com")).flags).toContain("homoglyph_domain"); // Cyrillic a
    expect(analyseDomain(parseUrl("https://pmkisan.gov.in@evil.xyz/login")).flags).toContain("userinfo_url");
  });
  it("flags shorteners, IP hosts, apk links", () => {
    expect(analyseDomain(parseUrl("https://bit.ly/3abc")).flags).toContain("url_shortener");
    expect(analyseDomain(parseUrl("http://192.168.4.5/claim")).flags).toContain("ip_host");
    expect(analyseDomain(parseUrl("https://example.com/PMKisan.apk")).flags).toContain("apk_file");
  });
  it("extracts bare domains but not emails", () => {
    expect(extractUrls("visit pmkisan.gov.in or mail help@gmail.com, e.g. now")).toEqual(["pmkisan.gov.in"]);
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });
});

describe("analyseScamText", () => {
  it("returns strong warning signs for an apk + urgency + lookalike message", () => {
    const r = analyseScamText({ text: "PM Kisan 16th instalment pending! Download PMKisan.apk from http://pmkisan-gov.in.xyz/app.apk. Last date today, click to claim." });
    expect(r.level).toBe("strong");
    const c = r.signals.map((s) => s.code);
    expect(c).toEqual(expect.arrayContaining(["apk_file", "urgency", "lookalike_domain"]));
    expect(r.actions).toContain("report_cybercrime");
    expect(r.schemes[0]).toMatchObject({ schemeId: "pm-kisan", linkStatus: "differs" });
  });
  it("flags OTP / PIN requests and fee demands", () => {
    expect(codes("Share your OTP to receive subsidy")).toContain("asks_otp_pin");
    expect(codes("Pay a processing fee of Rs. 500 to release your amount")).toContain("fee_demand");
    expect(codes("ओटीपी बताएं और पैसे पाएं")).toContain("asks_otp_pin");
    expect(codes("नोंदणी शुल्क ₹ 300 भरा")).toContain("fee_demand");
  });
  it("does not flag warnings that tell people NOT to share", () => {
    expect(codes("Your OTP is 123456. Do not share your OTP with anyone.")).not.toContain("asks_otp_pin");
    expect(codes("There is no processing fee for this scheme.")).not.toContain("fee_demand");
  });
  it("ignores postal PIN code requests", () => {
    expect(codes("Please enter your PIN code in the form")).not.toContain("asks_otp_pin");
  });
  it("handles Devanagari numerals and urgency in Hindi/Marathi", () => {
    expect(codes("२४ घंटे में खाता बंद हो जाएगा")).toContain("urgency");
    expect(codes("आजच शेवटची तारीख आहे")).toContain("urgency");
  });
  it("uses the receiving channel for sender-claim mismatches", () => {
    expect(codes("This is from the Government of India department", "whatsapp")).toContain("official_claim_channel");
    expect(codes("This is from the Government of India department", "sms_name")).not.toContain("official_claim_channel");
  });
  it("never reports a plain official link as strong, and never says 'safe'", () => {
    const r = analyseScamText({ text: "Check your status at https://pmkisan.gov.in/ whenever you like." });
    expect(r.level).toBe("few");
    expect(r.urls[0].official).toBe(true);
    expect(JSON.stringify(r).toLowerCase()).not.toContain("safe");
  });
  it("handles empty and URL-only input", () => {
    expect(analyseScamText({ text: "   " }).inputKind).toBe("empty");
    const u = analyseScamText({ text: "https://bit.ly/xyz" });
    expect(u.inputKind).toBe("url");
    expect(u.signals.map((s) => s.code)).toContain("url_shortener");
  });
  it("matches catalogue schemes and compares the link", () => {
    const ok = analyseScamText({ text: "PM Kisan update: see https://pmkisan.gov.in" });
    expect(ok.schemes[0]).toMatchObject({ schemeId: "pm-kisan", linkStatus: "matches" });
  });
});
