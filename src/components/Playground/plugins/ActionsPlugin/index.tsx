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

import { PLAYGROUND_TRANSFORMERS } from "../MarkdownTransformers";
import {
	SPEECH_TO_TEXT_COMMAND,
	SUPPORT_SPEECH_RECOGNITION,
} from "../SpeechToTextPlugin";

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
}: {
	isRichText: boolean;
}): JSX.Element {
	const [editor] = useLexicalComposerContext();
	const [isEditable, setIsEditable] = useState(() => editor.isEditable());
	const [isSpeechToText, setIsSpeechToText] = useState(false);
	const [connected, setConnected] = useState(false);
	const { isCollabActive } = useCollaborationContext();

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
		<div className="actions">
			{SUPPORT_SPEECH_RECOGNITION && (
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
					aria-label={`${isSpeechToText ? "Enable" : "Disable"} speech to text`}
				>
					<i className="mic" />
				</button>
			)}
			<button
				className={`action-button ${!isEditable ? "unlock" : "lock"}`}
				onClick={() => {
					// Send latest editor state to commenting validation server
					if (isEditable) {
						sendEditorState(editor);
					}
					editor.setEditable(!editor.isEditable());
				}}
				title="Read-Only Mode"
				aria-label={`${!isEditable ? "Unlock" : "Lock"} read-only mode`}
			>
				<i className={!isEditable ? "unlock" : "lock"} />
			</button>
			<button
				className="action-button"
				onClick={handleMarkdownToggle}
				title="Convert From Markdown"
				aria-label="Convert from markdown"
			>
				<i className="markdown" />
			</button>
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
	);
}
