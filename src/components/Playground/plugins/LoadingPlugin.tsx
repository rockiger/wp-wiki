import { $generateNodesFromDOM } from "@lexical/html"
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import { $restoreEditorState } from '@lexical/utils'
import { $getRoot, CLEAR_EDITOR_COMMAND, CLEAR_HISTORY_COMMAND } from "lexical"
import { useEffect, useRef } from "react"
import type { Page } from '../../../api'

interface Props {
	page: Page
}

export function LoadingPlugin({ page }: Props) {
	const [editor] = useLexicalComposerContext()
	const isLoaded = useRef<boolean>(false)

	useEffect(() => {
		const draft = JSON.parse(localStorage.getItem(`editorState_${page.id}`) || "null")
		if (draft && draft?.modified > page.modified && !isLoaded.current) {
			editor.update(() => {
				console.log("loading draft", draft)
				const newState = editor.parseEditorState(draft.content)
				$restoreEditorState(editor, newState)
				isLoaded.current = true
				editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined)
			})
		}
		if (typeof page.body === "string" && !isLoaded.current) {
			isLoaded.current = true
			// Restore from HTML (Quilljs legacy)
			editor.update(() => {
				if (page.body.startsWith("<") || page.body.length === 0) {
					console.log("page.body", page.body)
					const parser = new DOMParser()
					const dom = parser.parseFromString(page.body, "text/html")
					const nodes = $generateNodesFromDOM(editor, dom)
					// Clear editor
					$getRoot().clear()
					const selection = $getRoot().select()
					selection.insertNodes(nodes)
				} else if (page.body.startsWith("{")) {
					const newState = editor.parseEditorState(page.body)
					$restoreEditorState(editor, newState)


				}

				editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined)
			})
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	return null
}
