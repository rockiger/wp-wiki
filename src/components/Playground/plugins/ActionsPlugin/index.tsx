/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

import type { LexicalEditor } from "lexical";

import { $createCodeNode, $isCodeNode } from "@lexical/code";
import { exportFile, importFile } from "@lexical/file";
import {
	$convertFromMarkdownString,
	$convertToMarkdownString,
} from "@lexical/markdown";
import { useCollaborationContext } from "@lexical/react/LexicalCollaborationContext";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import { CONNECTED_COMMAND, TOGGLE_CONNECT_COMMAND } from "@lexical/yjs";
import { $createTextNode, $getRoot, COMMAND_PRIORITY_EDITOR } from "lexical";
import * as React from "react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@nextui-org/react";
import { PLAYGROUND_TRANSFORMERS } from "../MarkdownTransformers";
import {
	SPEECH_TO_TEXT_COMMAND,
	SUPPORT_SPEECH_RECOGNITION,
} from "../SpeechToTextPlugin";

import {
	TbEdit as EditIcon,
	TbEditOff as EditOffIcon,
	TbDeviceFloppy as SaveIcon,
	TbViewportNarrow as ViewportNarrowIcon,
	TbViewportWide as ViewportWideIcon,
} from "react-icons/tb";
import Breadcrumbs from "../../../Breadcrumbs";
import type { RouteItem } from "../../../Sidebar";
import { SAVE_COMMAND } from "../SavingPlugin";
import ToolbarPlugin from "../ToolbarPlugin";

async function sendEditorState(editor: LexicalEditor): Promise<void> {
	const stringifiedEditorState = JSON.stringify(editor.getEditorState());
	try {
		await fetch("http://localhost:1235/setEditorState", {
			body: stringifiedEditorState,
			headers: {
				Accept: "application/json",
				"Content-type": "application/json",
			},
			method: "POST",
		});
	} catch {
		// NO-OP
	}
}

async function validateEditorState(editor: LexicalEditor): Promise<void> {
	const stringifiedEditorState = JSON.stringify(editor.getEditorState());
	let response = null;
	try {
		response = await fetch("http://localhost:1235/validateEditorState", {
			body: stringifiedEditorState,
			headers: {
				Accept: "application/json",
				"Content-type": "application/json",
			},
			method: "POST",
		});
	} catch {
		// NO-OP
	}
	if (response !== null && response.status === 403) {
		throw new Error(
			"Editor state validation failed! Server did not accept changes.",
		);
	}
}

export default function ActionsPlugin({
	isRichText,
	breadcrumbs,
	useLinkEditMode,
	useWidth,
}: {
	isRichText: boolean;
	breadcrumbs: RouteItem[];
	useLinkEditMode: [boolean, React.Dispatch<React.SetStateAction<boolean>>];
	useWidth: [string, (w: "standard" | "wide") => void];
}): JSX.Element {
	const [editor] = useLexicalComposerContext();
	const [isEditable, setIsEditable] = useState(() => editor.isEditable());
	const [isSpeechToText, setIsSpeechToText] = useState(false);
	const [connected, setConnected] = useState(false);
	const { isCollabActive } = useCollaborationContext();
	const [isLinkEditMode, setIsLinkEditMode] = useLinkEditMode;
	const [width, setWidth] = useWidth;

	useEffect(() => {
		return mergeRegister(
			editor.registerEditableListener((editable) => {
				setIsEditable(editable);
			}),
			editor.registerCommand<boolean>(
				CONNECTED_COMMAND,
				(payload) => {
					const isConnected = payload;
					setConnected(isConnected);
					return false;
				},
				COMMAND_PRIORITY_EDITOR,
			),
		);
	}, [editor]);

	useEffect(() => {
		return editor.registerUpdateListener(
			({ dirtyElements, prevEditorState, tags }) => {
				// If we are in read only mode, send the editor state
				// to server and ask for validation if possible.
				if (
					!isEditable &&
					dirtyElements.size > 0 &&
					!tags.has("historic") &&
					!tags.has("collaboration")
				) {
					validateEditorState(editor);
				}
			},
		);
	}, [editor, isEditable]);

	const handleMarkdownToggle = useCallback(() => {
		editor.update(() => {
			const root = $getRoot();
			const firstChild = root.getFirstChild();
			if ($isCodeNode(firstChild) && firstChild.getLanguage() === "markdown") {
				$convertFromMarkdownString(
					firstChild.getTextContent(),
					PLAYGROUND_TRANSFORMERS,
				);
			} else {
				const markdown = $convertToMarkdownString(PLAYGROUND_TRANSFORMERS);
				root
					.clear()
					.append(
						$createCodeNode("markdown").append($createTextNode(markdown)),
					);
			}
			root.selectEnd();
		});
	}, [editor]);

	return (
		<div className="actions border-b border-divider flex h-11 items-center justify-between pr-6 py-2">
			<div>
				{isEditable && isRichText ? (
					<ToolbarPlugin setIsLinkEditMode={setIsLinkEditMode} />
				) : (
					<Breadcrumbs breadcrumbs={breadcrumbs} className="pl-6" />
				)}
			</div>
			<div className="flex items-center mr-4">
				{/* //! {SUPPORT_SPEECH_RECOGNITION && (
					<button
						onClick={() => {
							editor.dispatchCommand(SPEECH_TO_TEXT_COMMAND, !isSpeechToText);
							setIsSpeechToText(!isSpeechToText);
						}}
						className={
							"action-button action-button-mic " +
							(isSpeechToText ? "active" : "")
						}
						title="Speech To Text"
						aria-label={`${
							isSpeechToText ? "Enable" : "Disable"
						} speech to text`}
					>
						<i className="mic" />
					</button>
				)} */}
				{/* Width Toggle */}
				{/* Save Button */}
				{isEditable ? (
					<React.Fragment>
						<Button
							aria-label="Revert page without saving"
							isIconOnly
							onPress={() => {
								width === "standard" ? setWidth("wide") : setWidth("standard");
							}}
							size="sm"
							variant="light"
						>
							{width === "wide" ? (
								<ViewportNarrowIcon size={22} strokeWidth={1} />
							) : (
								<ViewportWideIcon size={22} strokeWidth={1} />
							)}
						</Button>
						<Button
							aria-label="Revert page without saving"
							isIconOnly
							onPress={() => {
								setIsEditable(false);
								editor.setEditable(!editor.isEditable());
							}}
							size="sm"
							variant="light"
						>
							<EditOffIcon size={22} strokeWidth={1} />
						</Button>
					</React.Fragment>
				) : (
					<div className="text-default-500 text-sm">
						Last updated on{" "}
						{new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(
							new Date(),
						)}
					</div>
				)}
				<Button
					aria-label={!isEditable ? "Stop editing" : "Edit page"}
					isIconOnly
					onPress={() => {
						// Send latest editor state to commenting validation server
						if (isEditable) {
							sendEditorState(editor);
							editor.dispatchCommand(SAVE_COMMAND, "");
						}
						editor.setEditable(!editor.isEditable());
					}}
					size="sm"
					title="Edit page (e)"
					variant="light"
				>
					{!isEditable ? (
						<EditIcon size={22} strokeWidth={1} />
					) : (
						<SaveIcon size={22} strokeWidth={1} />
					)}
				</Button>
				{/* //!<button
					className="action-button"
					onClick={handleMarkdownToggle}
					title="Convert From Markdown"
					aria-label="Convert from markdown"
				>
					<i className="markdown" />
				</button> */}
				{isCollabActive && (
					<button
						className="action-button connect"
						onClick={() => {
							editor.dispatchCommand(TOGGLE_CONNECT_COMMAND, !connected);
						}}
						title={`${
							connected ? "Disconnect" : "Connect"
						} Collaborative Editing`}
						aria-label={`${
							connected ? "Disconnect from" : "Connect to"
						} a collaborative editing server`}
					>
						<i className={connected ? "disconnect" : "connect"} />
					</button>
				)}
			</div>
		</div>
	);
}
