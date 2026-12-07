// test/vtl.test.ts
import { readFileSync } from "node:fs";
import { render } from "velocityjs";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";

const config = parse(readFileSync("serverless.yml", "utf8"));
const integration = config.resources.Resources.RegistrationPost.Properties.Integration;
const requestTemplate: string = integration.RequestTemplates["application/json"];
const responseTemplate: string = integration.IntegrationResponses[0].ResponseTemplates["application/json"];

// Small stand-in for the API Gateway variables our templates use
function context(body: string) {
  return {
    input: { body },
    context: { requestId: "c0ffee00-1234-4abc-9def-000000000001" },
    util: { urlEncode: (s: string) => encodeURIComponent(s) },
  };
}

describe("request template", () => {
  it("builds a SendMessage call with body and registrationId", () => {
    const body = JSON.stringify({ name: "Jordan Runner", email: "jordan@example.org", distance: "10km" });
    const form = new URLSearchParams(render(requestTemplate, context(body)));

    expect(form.get("Action")).toBe("SendMessage");
    expect(form.get("MessageBody")).toBe(body);
    expect(form.get("MessageAttribute.1.Name")).toBe("registrationId");
    expect(form.get("MessageAttribute.1.Value.StringValue")).toBe("c0ffee00-1234-4abc-9def-000000000001");
  });

  it("survives special characters like & and + in the body", () => {
    const body = JSON.stringify({ name: "Kim & Co + 1", email: "kim@example.org", distance: "5km" });
    const form = new URLSearchParams(render(requestTemplate, context(body)));

    expect(JSON.parse(form.get("MessageBody") ?? "{}").name).toBe("Kim & Co + 1");
  });
});

describe("response template", () => {
  it("returns valid JSON with the registrationId", () => {
    const response = JSON.parse(render(responseTemplate, context("{}")));
    expect(response).toEqual({ registrationId: "c0ffee00-1234-4abc-9def-000000000001", status: "accepted" });
  });
});
