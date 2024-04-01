import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function keys<T extends object>(obj: T) {
    return Object.keys(obj) as (keyof T)[];
}

export function log<T>(message: T, ...optionalParams: any[]) {
    console.log(message, ...optionalParams);
    return message;
}

//! implement this for object types
/**
 * Finds and returns the first element in the array that satisfies the provided condition.
 *
 * @param collection - The collection (only array at the moment) to search for the element.
 * @param predicate - The function or array used to test each element of the array.
 * @return - The first element in the array that satisfies the provided condition, or undefined if no elements pass the test.
 */
export function find(
    collection: Readonly<any[]>,
    predicate:
        | ((
              value: Readonly<any>,
              index: number,
              obj: Readonly<any[]>
          ) => boolean)
        | any[]
) {
    if (typeof predicate === "function") {
        return collection.find(predicate);
    }
    const [ky, value] = predicate;
    if (typeof ky !== "string" || typeof value === "undefined")
        return undefined;
    return collection.find((v) => v?.[ky] === value);
}

/**
 * Evaluates the given forms in order, the result of each form will be added last or first in the next form.
 * @example thread(
 *             arr,
 *             fn1,
 *             [fn2, arg2]
 *          )
 * @param {'->' | '->>'} threadType ->> for thread last and -> for thread first
 * @param {*} initialValue
 * @param  {...any} forms
 * @returns any
 */
export const threadBase = (
    threadType: "->" | "->>",
    initialValue: any,
    ...forms: any[]
) => {
    return forms.reduce((acc, curVal) => {
        if (Array.isArray(curVal)) {
            const [head, ...rest] = curVal;
            return threadType === "->"
                ? head.apply(this, [acc, ...rest])
                : head.apply(this, [...rest, acc]);
        } else {
            return curVal(acc);
        }
    }, initialValue);
};

export function thread<A, B>(
    initialValue: A,
    form1: ((input: A) => B) | [(input: A, ...args: any[]) => B, ...args: any]
): B;
export function thread<A, B, C>(
    initialValue: A,
    form1: ((input: A) => B) | [(input: A, ...args: any[]) => B, ...args: any],
    form2: ((input: B) => C) | [(input: B, ...args: any[]) => C, ...args: any]
): C;
export function thread(initialValue: any, ...forms: any) {
    return threadBase("->", initialValue, ...forms);
}

/**
 * Log a value to the console and return it again. Useful for logging a provisional result from the thread function.
 * @param {any} x the value to log
 * @return {any} the given value x
 */
export const trace = (x: any) => {
    console.log(x);
    return x;
};

/**
 * Helper function for pick and omit
 * @param obj
 * @param predicate
 */
function basePick<T extends {}, K extends keyof T>(
    obj: T,
    predicate: (k: string) => boolean
): Pick<T, K> {
    return Object.keys(obj)
        .filter(predicate)
        .reduce(
            (filteredObj: Pick<T, K>, key) => ({
                ...filteredObj,
                [key]: obj[key as keyof T],
            }),
            {} as Pick<T, K>
        );
}

/**
 * Creates an object composed of the picked object properties. Helpful when using TypeScripts's Pick utility type.
 * @param obj - the source object
 * @param keys - array of keys to pick
 */
export const pick = <T extends {}, K extends keyof T>(
    obj: T,
    keys: Array<K>
): Pick<T, K> => basePick(obj, (k) => keys.includes(k as K));

/**
 * The opposite of pick; this method creates an object composed minus the properties given in the keys. Helpful when using TypeScripts's Pick utility type.
 * @param obj - the source object
 * @param keys - array of keys to omit
 */
export const omit = <T extends {}, K extends keyof T>(
    obj: T,
    keys: Array<K>
): Omit<T, K> => basePick(obj, (k) => !keys.includes(k as K));
