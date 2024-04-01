import { describe, it, expect } from "vitest";
import { omit, pick } from "./utils";

describe("pick", () => {
    const testObject = {
        nummer: "123456",
        datum: "2018-10-12",
        bestellungsnummer: "987654123",
    };

    it("picks specified keys from object", () => {
        const pickedObject = pick(testObject, ["datum", "nummer"]);
        expect(pickedObject).toEqual({
            nummer: "123456",
            datum: "2018-10-12",
        });
    });

    it("returns an empty object if no keys are picked", () => {
        const pickedObject = pick(testObject, []);
        expect(pickedObject).toEqual({});
    });

    it("returns the same object if all keys are picked", () => {
        const pickedObject = pick(testObject, [
            "nummer",
            "datum",
            "bestellungsnummer",
        ]);
        expect(pickedObject).toEqual({
            nummer: "123456",
            datum: "2018-10-12",
            bestellungsnummer: "987654123",
        });
    });
});

describe("omit function", () => {
    const testObject = {
        nummer: "123456",
        datum: "2018-10-12",
        bestellungsnummer: "987654123",
    };

    it("excludes specified keys from object", () => {
        const omittedObject = omit(testObject, ["nummer"]);
        expect(omittedObject).toEqual({
            datum: "2018-10-12",
            bestellungsnummer: "987654123",
        });
    });

    it("returns an empty object if all keys are omitted", () => {
        const omittedObject = omit(testObject, [
            "nummer",
            "datum",
            "bestellungsnummer",
        ]);
        expect(omittedObject).toEqual({});
    });

    it("returns the same object if no keys are omitted", () => {
        const omittedObject = omit(testObject, []);
        expect(omittedObject).toEqual(testObject);
    });
});
