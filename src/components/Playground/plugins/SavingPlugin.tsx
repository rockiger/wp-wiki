import { $generateHtmlFromNodes } from "@lexical/html";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { type LexicalCommand, createCommand } from "lexical";
import { useEffect } from "react";

const SAVE_COMMAND: LexicalCommand<string> = createCommand();
export function SavingPlugin({
	handleSave,
}: {
	handleSave: (html: string) => void;
}) {
	const [editor] = useLexicalComposerContext();

	useEffect(() => {
		editor.update(() => {
			const htmlString = $generateHtmlFromNodes(editor, null);
			console.log("htmlString", htmlString);
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		return editor.registerCommand(
			SAVE_COMMAND,
			(_) => {
				const htmlString = $generateHtmlFromNodes(editor, null);
				console.log("htmlString", htmlString);
				handleSave(htmlString);
				return true;
			},
			4,
		);
	}, [editor, handleSave]);

	return (
		<>
			<div className="my-4">
				<button
					onClick={() => {
						editor.dispatchCommand(SAVE_COMMAND, "");
					}}
				>
					Save
				</button>
			</div>
		</>
	);
}
