import { describe, expect, it } from "vitest";
import { removePrivateInTitle } from "./api";

describe("removePrivateInTitle", () => {
	it("should remove English version of Private: ", () => {
		const expected = "This is an English Title";
		const got = removePrivateInTitle("Private: This is an English Title");

		expect(got).toEqual(expected);
	});
	it("should remove German version of Private: ", () => {
		const expected = "Das ist ein deutscher Titel";
		const got = removePrivateInTitle("Privat: Das ist ein deutscher Titel");

		expect(got).toEqual(expected);
	});
	it("should remove any version of Private: ", () => {
		const expected = "Lorem ipsum";
		const got = removePrivateInTitle("Lorem: Lorem ipsum");

		expect(got).toEqual(expected);
	});
	it("should return the same string if there is no colon", () => {
		const expected = "Lorem ipsum";
		const got = removePrivateInTitle("Lorem ipsum");

		expect(got).toEqual(expected);
	});
});
