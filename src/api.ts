import reactPress from "./reactPress";

import {
	type UseMutationOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import apiFetch from "@wordpress/api-fetch";
import { addQueryArgs } from "@wordpress/url";
import type {
	WikipageResponse,
	WikipagesResponseNode,
	WikispaceResponse,
} from "./api-types";
import { omit } from "./lib/utils";
apiFetch.use(
	import.meta.env.PROD
		? apiFetch.createNonceMiddleware(reactPress.api.nonce)
		: (options, next) => {
				const { headers = {} } = options;
				return next({
					...options,
					headers: {
						...headers,
						Authorization: `Basic ${btoa("admin:pass")}`,
					},
				});
			},
);

apiFetch.use(
	apiFetch.createRootURLMiddleware(
		import.meta.env.PROD
			? `${reactPress?.api.rest_url}`
			: "http://127.0.0.1:8080/wp-json/",
	),
);

/**
 * Consumes the properties of the new page and creates the
 * new page in WordPress. One of title or content is required.
 * @returns
 */
export async function postPage({
	spaceId = 0,
	title = "",
	content = "",
	parentId = 0,
}) {
	const response = await apiFetch({
		path: "/wp/v2/wikipages",
		method: "POST",
		data: {
			title,
			content,
			wikispaces: spaceId,
			parent: parentId,
		},
	});

	return normalizeWikipageResponse(response as WikipageResponse);
}

function normalizeWikispaceResponseArray(nodes: WikispaceResponse[]) {
	return nodes?.map((node) => {
		const { count, description, id, name, slug } = node;
		return {
			count,
			description,
			id,
			name,
			slug,
		};
	});
}
export type Wikispace = ReturnType<typeof normalizeWikispaceResponseArray>;
export async function fetchSpaces() {
	const response = await apiFetch({
		path: "/wp/v2/wikispaces",
	});

	if (!response) return [];
	return normalizeWikispaceResponseArray(response as WikispaceResponse[]);
}

export const spacesQuery = () => ({
	queryKey: ["spaces"],
	queryFn: async () => fetchSpaces(),
});
export const useFetchSpaces = () => {
	return useQuery({ ...spacesQuery(), initialData: [] });
};
export type Space = ReturnType<typeof normalizeWikispaceResponseArray>[0];

export const normalizeWikipageResponse = (data: WikipageResponse) => {
	const {
		author,
		content,
		date,
		excerpt,
		id,
		isOverview,
		modified,
		parent,
		status,
		title,
		wikispace,
		width,
	} = data;

	return {
		author,
		body: content.raw,
		created: date,
		excerpt: excerpt.rendered,
		id,
		isOverview,
		modified: modified,
		parentId: parent,
		status,
		title:
			status === "private"
				? removePrivateInTitle(title.rendered)
				: title.rendered,
		wikispace,
		width,
	};
};
export type Page = ReturnType<typeof normalizeWikipageResponse>;

export const normalizeWikipagesResponseNode = (data: WikipagesResponseNode) => {
	const {
		author,
		date,
		excerpt,
		id,
		isOverview,
		modified,
		parent,
		status,
		title,
		wikispace,
		width,
	} = data;

	return {
		author,
		created: date,
		excerpt: excerpt.rendered,
		id,
		isOverview,
		modified: modified,
		parentId: parent,
		status,
		title:
			status === "private"
				? removePrivateInTitle(title.rendered)
				: title.rendered,
		wikispace,
		width,
	};
};
export type PageNode = ReturnType<typeof normalizeWikipagesResponseNode>;

export async function fetchPage(id: string) {
	const queryParams = {
		_fields:
			"author,content,date,excerpt,id,isOverview,modified,modified_gmt,parent,status,title, wikispaces, wikispace, wikispaceId, width",
		context: "edit",
	};
	const response = await apiFetch({
		path: addQueryArgs(`/wp/v2/wikipages/${id}`, queryParams),
	});

	if (!response) return undefined;

	return normalizeWikipageResponse(response as WikipageResponse);
}

export const pageQuery = (id: string) => ({
	queryKey: ["page", id],
	queryFn: async () => fetchPage(id),
});

export function useFetchPage(id: string) {
	return useQuery({ ...pageQuery(id) });
}

function normalizeWikipageResponseArray(
	nodes: WikipagesResponseNode[],
): PageNode[] {
	return nodes.map((node) => normalizeWikipagesResponseNode(node));
}

export async function fetchPages(search = "") {
	const queryParams = {
		status: "draft,publish,private,pending",
		per_page: "100",
		_fields:
			"author,date,excerpt,id,isOverview,modified,parent,status,title, wikispaces, wikispace, wikispaceId, raw_title",
		search,
	};
	const response = await apiFetch({
		path: addQueryArgs("/wp/v2/wikipages", queryParams),
	});

	if (!response) return [];
	return normalizeWikipageResponseArray(response as WikipagesResponseNode[]);
}

export const pagesQuery = () => ({
	queryKey: ["pages"],
	queryFn: async () => fetchPages(),
});

export const useFetchPages = () => {
	return useQuery({ ...pagesQuery(), initialData: [] });
};

interface UpdatePageArgs {
	body?: string;
	id: number;
	title?: string;
	spaceId?: number;
	parentId?: number;
}

/**
 * Consumes the varibles object of the new properties of the
 * new page and update the
 * page in WordPress.
 * @returns
 */
export async function updatePage({
	body,
	id,
	parentId,
	spaceId,
	title,
}: UpdatePageArgs) {
	try {
		const response = await apiFetch({
			path: `/wp/v2/wikipages/${id}`,
			method: "POST",
			data: {
				title,
				content: body,
				wikispaces: spaceId,
				parent: parentId,
			},
		});
		console.log("updatePage", response);
		return normalizeWikipageResponse(response as WikipageResponse);
	} catch (error) {
		console.error("update page error", error);

		//@ts-ignore
		if (error?.code === "rest_cookie_invalid_nonce") {
			throw new Error("Invalid nonce");
		} else {
			throw error;
		}
	}
}

export const useUpdatePage = (
	options: Omit<UseMutationOptions, "mutationFn"> = {},
) => {
	const queryClient = useQueryClient();
	//@ts-ignore
	const { mutate, ...rest } = useMutation({
		...options,
		mutationKey: ["updatePage"],
		//@ts-ignore
		mutationFn: (args: UpdatePageArgs) => updatePage(args),
		onSuccess: (data, variables, context) => {
			if (options?.onSuccess) {
				//@ts-ignore
				options.onSuccess(data, variables, context);
			}
			queryClient.setQueryData(["page", `${data?.id}`], data);
			const pages = queryClient.getQueryData(pagesQuery().queryKey) as Page[];
			queryClient.setQueryData(
				pagesQuery().queryKey,
				pages.map((p) => (p.id === data.id ? omit(data, ["body"]) : p)),
			);
		},
	});

	return { updatePage: mutate, ...rest };
};

interface UpdatePageMetaArgs {
	id: number;
	isOverview?: boolean;
	width?: string;
}

/**
 * Consumes the varibles object of the new meta properties
 * and updates the page meta in WordPress.
 */
export async function updatePageMeta({
	id,
	isOverview,
	width,
}: UpdatePageMetaArgs) {
	const response = await apiFetch({
		path: `/wp/v2/wikipages/${id}`,
		method: "POST",
		data: {
			meta: {
				isOverview,
				width,
			},
		},
	});

	return normalizeWikipageResponse(response as WikipageResponse);
}

export const useUpdatePageMeta = (
	options: Omit<UseMutationOptions, "mutationFn"> = {},
) => {
	//@ts-ignore
	const { mutate, ...rest } = useMutation({
		...options,
		mutationKey: ["updatePageMeta"],
		//@ts-ignore
		mutationFn: (args: UpdatePageMetaArgs) => updatePageMeta(args),
	});

	return { updatePageMeta: mutate, ...rest };
};

export const uploadFile = async (file: File) => {
	const formData = new FormData();
	formData.append("file", file);
	formData.append(
		"title",
		file.name ?? file.type.replace("/", ".") ?? "fuckyou",
	);

	const response = await fetch("http://127.0.0.1:8080/wp-json/wp/v2/media", {
		method: "POST",
		body: formData,
		headers: new Headers({
			Authorization: `Basic ${btoa("admin:pass")}`,
			//'Content-Type': 'multipart/form-data',
			"Content-Disposition": `form-data; filename=${
				file.name || file.type.replace("/", ".")
			}`,
		}),
	});
	const responseJson = await response.json();

	return (getSourceUrl("medium_large", responseJson) ??
		getSourceUrl("large", responseJson) ??
		getSourceUrl("1536x1536", responseJson) ??
		getSourceUrl("full", responseJson) ??
		getSourceUrl("large", responseJson) ??
		getSourceUrl("thumbnail", responseJson) ??
		responseJson?.source_url ??
		"") as string;
};

// Helpers

function getSourceUrl(
	imageSize: string,
	responseJson: Record<string, any>,
): string | undefined {
	return responseJson?.media_details?.sizes?.[imageSize]?.source_url;
}

export function removePrivateInTitle(renderedTitle: string) {
	const colonPosition = renderedTitle.indexOf(": ");
	return colonPosition === -1
		? renderedTitle
		: renderedTitle.slice(colonPosition + 2);
}

export async function fetchTimezoneOffset() {
	const queryParams = {
		_fields: "gmt_offset",
	};
	const response = await apiFetch({
		path: addQueryArgs("/", queryParams),
	});

	if (!response) return undefined;

	const { gmt_offset } = response as { gmt_offset: string };

	return gmt_offset;
}

export const timezoneOffsetQuery = () => ({
	queryKey: ["timezoneOffset"],
	queryFn: async () => fetchTimezoneOffset(),
});

export function useFetchTimezoneOffset() {
	return useQuery(timezoneOffsetQuery());
}
