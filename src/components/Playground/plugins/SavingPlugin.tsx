import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import { mergeRegister } from '@lexical/utils'
import { useDebounceFn } from 'ahooks'
import { type LexicalCommand, createCommand } from "lexical"
import { useEffect } from "react"
export const SAVE_COMMAND: LexicalCommand<string> = createCommand()
export function SavingPlugin({
	handleSave,
	pageId,
}: {
	handleSave: (html: string) => void
	pageId: number
}) {
	const [editor] = useLexicalComposerContext()
	const { run } = useDebounceFn(() => {
		const timezoneOffset = Number(localStorage.getItem("timezoneOffset") ?? '0')
		const modified = new Date(new Date().getTime() + timezoneOffset * 60 * 60 * 1000).toISOString()

		localStorage.setItem(`editorState_${pageId}`, JSON.stringify({ modified, content: JSON.stringify(editor.getEditorState()) }))
	}, { wait: 1000 })

	// biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
	useEffect(() => {
		editor.update(() => {
			//const htmlString = $generateHtmlFromNodes(editor, null)
			//console.log("htmlString", htmlString)
			console.log("toJson", JSON.parse(JSON.stringify(editor.getEditorState())))
		})
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	useEffect(() => {
		return mergeRegister(
			editor.registerUpdateListener(({ dirtyElements, dirtyLeaves }) => {
				if (dirtyElements.size > 0 || dirtyLeaves.size > 0) {
					run()
				}
			}),
		)
	}, [editor, run])

	useEffect(() => {
		return editor.registerCommand(
			SAVE_COMMAND,
			(_) => {
				handleSave(JSON.stringify(editor.getEditorState()))
				return true
			},
			4,
		)
	}, [editor, handleSave])

	return null
}
