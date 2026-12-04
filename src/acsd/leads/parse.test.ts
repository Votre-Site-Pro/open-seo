import { describe, expect, it } from "vitest";
import { parseLeadBody } from "./parse";

const FORM = "application/x-www-form-urlencoded";

describe("parseLeadBody", () => {
  it("reads an Elementor webhook with field labels as keys", () => {
    const body = new URLSearchParams({
      Nom: "Marie Dupont",
      "E-mail": "marie@example.be",
      Téléphone: "+32 470 00 00 00",
      Message: "Devis toiture",
      "Page URL": "https://client.be/contact/",
      "Remote IP": "1.2.3.4",
      "User Agent": "Mozilla",
    }).toString();
    expect(parseLeadBody(FORM, body)).toMatchObject({
      name: "Marie Dupont",
      email: "marie@example.be",
      phone: "+32 470 00 00 00",
      message: "Devis toiture",
      pageUrl: "https://client.be/contact/",
      fields: [
        ["Nom", "Marie Dupont"],
        ["E-mail", "marie@example.be"],
        ["Téléphone", "+32 470 00 00 00"],
        ["Message", "Devis toiture"],
      ],
    });
  });

  it("reads Elementor's Advanced Data format", () => {
    const body = new URLSearchParams({
      "form[name]": "Contact",
      "fields[name][title]": "Name",
      "fields[name][value]": "Jan",
      "fields[email][title]": "Email",
      "fields[email][value]": "jan@example.be",
      "meta[page_url][value]": "https://client.be/",
      "meta[remote_ip][value]": "1.2.3.4",
    }).toString();
    expect(parseLeadBody(FORM, body)).toMatchObject({
      formName: "Contact",
      name: "Jan",
      email: "jan@example.be",
      pageUrl: "https://client.be/",
      fields: [
        ["Name", "Jan"],
        ["Email", "jan@example.be"],
      ],
    });
  });

  it("reads a JetFormBuilder JSON webhook", () => {
    const body = JSON.stringify({
      your_name: "Ana",
      contact: "ana@example.ro",
      services: ["SEO", "Ads"],
    });
    expect(parseLeadBody("application/json", body)).toMatchObject({
      name: "Ana",
      email: "ana@example.ro",
      fields: [
        ["your_name", "Ana"],
        ["contact", "ana@example.ro"],
        ["services", "SEO, Ads"],
      ],
    });
  });

  it("rejects a body without fields", () => {
    expect(parseLeadBody("application/json", "[]")).toBeNull();
    expect(parseLeadBody(FORM, "")).toBeNull();
  });
});
