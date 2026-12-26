// test/beleg-schema.test.ts
import { describe, expect, it } from 'vitest';
import { BELEG_JSON_SCHEMA, BelegSchema } from '../src/beleg-schema.js';

type Knoten = Record<string, unknown>;

function alleObjekte(knoten: unknown, liste: Knoten[] = []): Knoten[] {
  if (knoten && typeof knoten === 'object') {
    const k = knoten as Knoten;
    if (k.type === 'object') liste.push(k);
    Object.values(k).forEach((wert) => alleObjekte(wert, liste));
  }
  return liste;
}

describe('BELEG_JSON_SCHEMA', () => {
  it('sets additionalProperties to false and makes all fields required in every object', () => {
    for (const objekt of alleObjekte(BELEG_JSON_SCHEMA)) {
      expect(objekt.additionalProperties).toBe(false);
      expect([...(objekt.required as string[])].sort()).toEqual(
        Object.keys(objekt.properties as Knoten).sort(),
      );
    }
  });

  it('uses no keywords that structured outputs rejects', () => {
    const json = JSON.stringify(BELEG_JSON_SCHEMA);
    for (const verboten of ['minimum', 'maximum', 'multipleOf', 'minLength', 'maxLength']) {
      expect(json).not.toContain(`"${verboten}"`);
    }
  });

  it('has the same fields as the Zod schema', () => {
    expect(Object.keys(BELEG_JSON_SCHEMA.properties).sort()).toEqual(
      Object.keys(BelegSchema.shape).sort(),
    );
  });
});
