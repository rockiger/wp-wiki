/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

import {
	$createCodeNode,
	$isCodeNode,
	CODE_LANGUAGE_FRIENDLY_NAME_MAP,
	CODE_LANGUAGE_MAP,
	getLanguageFriendlyName,
} from "@lexical/code";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
	$isListNode,
	INSERT_CHECK_LIST_COMMAND,
	INSERT_ORDERED_LIST_COMMAND,
	INSERT_UNORDERED_LIST_COMMAND,
	ListNode,
} from "@lexical/list";
import { INSERT_EMBED_COMMAND } from "@lexical/react/LexicalAutoEmbedPlugin";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isDecoratorBlockNode } from "@lexical/react/LexicalDecoratorBlockNode";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import {
	$createHeadingNode,
	$createQuoteNode,
	$isHeadingNode,
	$isQuoteNode,
	type HeadingTagType,
} from "@lexical/rich-text";
import {
	$getSelectionStyleValueForProperty,
	$isParentElementRTL,
	$patchStyleText,
	$setBlocksType,
} from "@lexical/selection";
import { $isTableNode, $isTableSelection } from "@lexical/table";
import {
	$findMatchingParent,
	$getNearestBlockElementAncestorOrThrow,
	$getNearestNodeOfType,
	mergeRegister,
} from "@lexical/utils";
import {
	$createParagraphNode,
	$getNodeByKey,
	$getRoot,
	$getSelection,
	$isElementNode,
	$isRangeSelection,
	$isRootOrShadowRoot,
	$isTextNode,
	CAN_REDO_COMMAND,
	CAN_UNDO_COMMAND,
	COMMAND_PRIORITY_CRITICAL,
	COMMAND_PRIORITY_NORMAL,
	type ElementFormatType,
	FORMAT_ELEMENT_COMMAND,
	FORMAT_TEXT_COMMAND,
	INDENT_CONTENT_COMMAND,
	KEY_MODIFIER_COMMAND,
	type LexicalEditor,
	type LexicalNode,
	type NodeKey,
	OUTDENT_CONTENT_COMMAND,
	REDO_COMMAND,
	SELECTION_CHANGE_COMMAND,
	UNDO_COMMAND,
} from "lexical";
import { type Dispatch, useCallback, useEffect, useState } from "react";
import type * as React from "react";
import { IS_APPLE } from "../../shared/environment";

import {
	Button,
	Divider,
	Dropdown,
	DropdownItem,
	DropdownMenu,
	DropdownSection,
	DropdownTrigger,
} from "@nextui-org/react";
import {
	TbPlus as AddIcon,
	TbAlignCenter as AlignCenterIcon,
	TbAlignJustified as AlignJustifiedIcon,
	TbAlignLeft as AlignLeftIcon,
	TbAlignRight as AlignRightIcon,
	TbBold as BoldIcon,
	TbList as BulletListIcon,
	TbCaretRight as CaretRightIcon,
	TbListCheck as CheckListIcon,
	TbClearFormatting as ClearFormattingIcon,
	TbCode as CodeIcon,
	TbColumns3 as ColumnsIcon,
	TbVectorTriangle as DiagramIcon,
	TbPlusMinus as EquationIcon,
	TbTypography as FontIcon,
	TbGif as GifIcon,
	TbH1 as H1Icon,
	TbH2 as H2Icon,
	TbH3 as H3Icon,
	TbH4 as H4Icon,
	TbH5 as H5Icon,
	TbH6 as H6Icon,
	TbSeparatorHorizontal as HorizontalRuleIcon,
	TbPhoto as ImageIcon,
	TbIndentIncrease as IndentIcon,
	TbItalic as ItalicIcon,
	TbLetterCase as LetterCaseIcon,
	TbLink as LinkIcon,
	TbListNumbers as NumberListIcon,
	TbIndentDecrease as OutdentIcon,
	TbPageBreak as PageBreakIcon,
	TbClearAll as ParagraphIcon,
	TbQuote as QuoteIcon,
	TbArrowForwardUp as RedoIcon,
	TbSticker as StickyIcon,
	TbStrikethrough as StrikethroughIcon,
	TbSubscript as SubscriptIcon,
	TbSuperscript as SuperscriptIcon,
	TbTable as TableIcon,
	TbUnderline as UnderlineIcon,
	TbArrowBackUp as UndoIcon,
} from "react-icons/tb";
import { cn } from "../../../../lib/utils";
import useModal from "../../hooks/useModal";
import catTypingGif from "../../images/cat-typing.gif";
import { $createStickyNode } from "../../nodes/StickyNode";
import DropdownColorPicker from "../../ui/DropdownColorPicker";
import { getSelectedNode } from "../../utils/getSelectedNode";
import { sanitizeUrl } from "../../utils/url";
import { EmbedConfigs } from "../AutoEmbedPlugin";
import { INSERT_COLLAPSIBLE_COMMAND } from "../CollapsiblePlugin";
import { InsertEquationDialog } from "../EquationsPlugin";
import { INSERT_EXCALIDRAW_COMMAND } from "../ExcalidrawPlugin";
import {
	INSERT_IMAGE_COMMAND,
	InsertImageDialog,
	type InsertImagePayload,
} from "../ImagesPlugin";
import { InsertInlineImageDialog } from "../InlineImagePlugin";
import InsertLayoutDialog from "../LayoutPlugin/InsertLayoutDialog";
import { INSERT_PAGE_BREAK } from "../PageBreakPlugin";
import { InsertPollDialog } from "../PollPlugin";
import { InsertTableDialog } from "../TablePlugin";
import FontSize from "./fontSize";

const blockTypeToBlockIcon = {
	bullet: <BulletListIcon size={20} />,
	check: <CheckListIcon size={20} />,
	code: <CodeIcon size={20} />,
	h1: <H1Icon size={20} />,
	h2: <H2Icon size={20} />,
	h3: <H3Icon size={20} />,
	h4: <H4Icon size={20} />,
	h5: <H5Icon size={20} />,
	h6: <H6Icon size={20} />,
	number: <NumberListIcon size={20} />,
	paragraph: <ParagraphIcon size={20} />,
	quote: <QuoteIcon size={20} />,
};

const blockTypeToBlockName = {
	bullet: "Bulleted List",
	check: "Check List",
	code: "Code Block",
	h1: "Heading 1",
	h2: "Heading 2",
	h3: "Heading 3",
	h4: "Heading 4",
	h5: "Heading 5",
	h6: "Heading 6",
	number: "Numbered List",
	paragraph: "Normal",
	quote: "Quote",
};

const rootTypeToRootName = {
	root: "Root",
	table: "Table",
};

function getCodeLanguageOptions(): [string, string][] {
	const options: [string, string][] = [];

	for (const [lang, friendlyName] of Object.entries(
		CODE_LANGUAGE_FRIENDLY_NAME_MAP,
	)) {
		options.push([lang, friendlyName]);
	}

	return options;
}

const CODE_LANGUAGE_OPTIONS = getCodeLanguageOptions();

const FONT_FAMILY_OPTIONS: [string, string][] = [
	["Arial", "Arial"],
	["Courier New", "Courier New"],
	["Georgia", "Georgia"],
	["Times New Roman", "Times New Roman"],
	["Trebuchet MS", "Trebuchet MS"],
	["Verdana", "Verdana"],
];

const FONT_SIZE_OPTIONS: [string, string][] = [
	["10px", "10px"],
	["11px", "11px"],
	["12px", "12px"],
	["13px", "13px"],
	["14px", "14px"],
	["15px", "15px"],
	["16px", "16px"],
	["17px", "17px"],
	["18px", "18px"],
	["19px", "19px"],
	["20px", "20px"],
];

const ELEMENT_FORMAT_OPTIONS: {
	[key in Exclude<ElementFormatType, "">]: {
		icon: React.ReactNode;
		iconRTL: React.ReactNode;
		name: string;
	};
} = {
	center: {
		icon: <AlignCenterIcon size={20} />,
		iconRTL: <AlignCenterIcon size={20} />,
		name: "Center Align",
	},
	end: {
		icon: <AlignRightIcon size={20} />,
		iconRTL: <AlignLeftIcon size={20} />,
		name: "End Align",
	},
	justify: {
		icon: <AlignJustifiedIcon size={20} />,
		iconRTL: <AlignJustifiedIcon size={20} />,
		name: "Justify Align",
	},
	left: {
		icon: <AlignLeftIcon size={20} />,
		iconRTL: <AlignLeftIcon size={20} />,
		name: "Left Align",
	},
	right: {
		icon: <AlignRightIcon size={20} />,
		iconRTL: <AlignRightIcon size={20} />,
		name: "Right Align",
	},
	start: {
		icon: <AlignLeftIcon size={20} />,
		iconRTL: <AlignRightIcon size={20} />,
		name: "Start Align",
	},
};

function dropDownActiveClass(active: boolean) {
	if (active) {
		return "active dropdown-item-active";
	}
	return "";
}

function BlockFormatDropDown({
	editor,
	blockType,
	rootType,
	disabled: isDisabled = false,
}: {
	blockType: keyof typeof blockTypeToBlockName;
	rootType: keyof typeof rootTypeToRootName;
	editor: LexicalEditor;
	disabled?: boolean;
}): JSX.Element {
	const formatParagraph = () => {
		editor.update(() => {
			const selection = $getSelection();
			if ($isRangeSelection(selection)) {
				$setBlocksType(selection, () => $createParagraphNode());
			}
		});
	};

	const formatHeading = (headingSize: HeadingTagType) => {
		if (blockType !== headingSize) {
			editor.update(() => {
				const selection = $getSelection();
				$setBlocksType(selection, () => $createHeadingNode(headingSize));
			});
		}
	};

	const formatBulletList = () => {
		if (blockType !== "bullet") {
			editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
		} else {
			formatParagraph();
		}
	};

	const formatCheckList = () => {
		if (blockType !== "check") {
			editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
		} else {
			formatParagraph();
		}
	};

	const formatNumberedList = () => {
		if (blockType !== "number") {
			editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
		} else {
			formatParagraph();
		}
	};

	const formatQuote = () => {
		if (blockType !== "quote") {
			editor.update(() => {
				const selection = $getSelection();
				$setBlocksType(selection, () => $createQuoteNode());
			});
		}
	};

	const formatCode = () => {
		if (blockType !== "code") {
			editor.update(() => {
				let selection = $getSelection();

				if (selection !== null) {
					if (selection.isCollapsed()) {
						$setBlocksType(selection, () => $createCodeNode());
					} else {
						const textContent = selection.getTextContent();
						const codeNode = $createCodeNode();
						selection.insertNodes([codeNode]);
						selection = $getSelection();
						if ($isRangeSelection(selection)) {
							selection.insertRawText(textContent);
						}
					}
				}
			});
		}
	};

	return (
		<Dropdown isDisabled={isDisabled}>
			<DropdownTrigger>
				<Button
					aria-label="Formatting options for text style"
					isDisabled={isDisabled}
					isIconOnly
					size="sm"
					variant="light"
				>
					{blockTypeToBlockIcon[blockType]}
				</Button>
			</DropdownTrigger>
			<DropdownMenu arial-label="Formatting options for text style">
				<DropdownItem
					className={cn(blockType === "paragraph" && "bg-blue-50")}
					onClick={formatParagraph}
					startContent={blockTypeToBlockIcon.paragraph}
					title="Paragraph"
				>
					Normal
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "h1" && "bg-blue-50")}
					onClick={() => formatHeading("h1")}
					startContent={blockTypeToBlockIcon.h1}
					title="Heading 1"
				>
					Heading 1
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "h2" && "bg-blue-50")}
					onClick={() => formatHeading("h2")}
					startContent={blockTypeToBlockIcon.h2}
				>
					Heading 2
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "h3" && "bg-blue-50")}
					onClick={() => formatHeading("h3")}
					startContent={blockTypeToBlockIcon.h3}
					title="Heading 3"
				>
					Heading 3
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "bullet" && "bg-blue-50")}
					onClick={formatBulletList}
					startContent={blockTypeToBlockIcon.bullet}
				>
					Bullet List
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "number" && "bg-blue-50")}
					onClick={formatNumberedList}
					startContent={blockTypeToBlockIcon.number}
					title="Numbered List"
				>
					Numbered List
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "check" && "bg-blue-50")}
					onClick={formatCheckList}
					startContent={blockTypeToBlockIcon.check}
					title="Check List"
				>
					Check List
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "quote" && "bg-blue-50")}
					onClick={formatQuote}
					startContent={blockTypeToBlockIcon.quote}
					title="Quote"
				>
					Quote
				</DropdownItem>
				<DropdownItem
					className={cn(blockType === "code" && "bg-blue-50")}
					onClick={formatCode}
					startContent={blockTypeToBlockIcon.code}
					title="Code Block"
				>
					Code Block
				</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	);
}

function FontDropDown({
	editor,
	value,
	style,
	isDisabled = false,
}: {
	editor: LexicalEditor;
	value: string;
	style: string;
	isDisabled?: boolean;
}): JSX.Element {
	const handleClick = useCallback(
		(option: string) => {
			editor.update(() => {
				const selection = $getSelection();
				if (selection !== null) {
					$patchStyleText(selection, {
						[style]: option,
					});
				}
			});
		},
		[editor, style],
	);

	const buttonAriaLabel =
		style === "font-family"
			? "Formatting options for font family"
			: "Formatting options for font size";

	return (
		<Dropdown isDisabled={isDisabled}>
			<DropdownTrigger>
				<Button
					aria-label={buttonAriaLabel}
					className="text-sm"
					isDisabled={isDisabled}
					size="sm"
					variant="light"
				>
					<FontIcon size={20} />
					{value}
				</Button>
			</DropdownTrigger>
			<DropdownMenu arial-label={buttonAriaLabel}>
				{(style === "font-family"
					? FONT_FAMILY_OPTIONS
					: FONT_SIZE_OPTIONS
				).map(([option, text]) => (
					<DropdownItem
						className={`item ${dropDownActiveClass(value === option)} ${
							style === "font-size" ? "fontsize-item" : ""
						}`}
						onClick={() => handleClick(option)}
						key={option}
					>
						<span className="text">{text}</span>
					</DropdownItem>
				))}
			</DropdownMenu>
		</Dropdown>
	);
}

function ElementFormatDropdown({
	editor,
	value,
	isRTL,
	isDisabled = false,
}: {
	editor: LexicalEditor;
	value: ElementFormatType;
	isRTL: boolean;
	isDisabled: boolean;
}) {
	const formatOption = ELEMENT_FORMAT_OPTIONS[value || "left"];

	return (
		<Dropdown isDisabled={isDisabled}>
			<DropdownTrigger>
				<Button
					aria-label="Formatting options for text style"
					isDisabled={isDisabled}
					isIconOnly
					size="sm"
					variant="light"
				>
					{isRTL ? formatOption.iconRTL : formatOption.icon}
				</Button>
			</DropdownTrigger>
			<DropdownMenu arial-label="Formatting options for text style">
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "left");
					}}
					startContent={ELEMENT_FORMAT_OPTIONS.left.icon}
				>
					Left Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "center");
					}}
					startContent={ELEMENT_FORMAT_OPTIONS.center.icon}
				>
					Center Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "right");
					}}
					startContent={ELEMENT_FORMAT_OPTIONS.right.icon}
				>
					Right Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "justify");
					}}
					startContent={ELEMENT_FORMAT_OPTIONS.justify.icon}
				>
					Justify Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "start");
					}}
					startContent={
						isRTL
							? ELEMENT_FORMAT_OPTIONS.start.iconRTL
							: ELEMENT_FORMAT_OPTIONS.start.icon
					}
				>
					Start Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "end");
					}}
					showDivider
					startContent={
						isRTL
							? ELEMENT_FORMAT_OPTIONS.end.iconRTL
							: ELEMENT_FORMAT_OPTIONS.end.icon
					}
				>
					End Align
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
					}}
					startContent={
						isRTL ? <IndentIcon size={20} /> : <OutdentIcon size={20} />
					}
				>
					Outdent
				</DropdownItem>
				<DropdownItem
					onClick={() => {
						editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
					}}
					startContent={
						isRTL ? <OutdentIcon size={20} /> : <IndentIcon size={20} />
					}
				>
					Indent
				</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	);
}

export default function ToolbarPlugin({
	setIsLinkEditMode,
}: {
	setIsLinkEditMode: Dispatch<boolean>;
}): JSX.Element {
	const [editor] = useLexicalComposerContext();
	const [activeEditor, setActiveEditor] = useState(editor);
	const [blockType, setBlockType] =
		useState<keyof typeof blockTypeToBlockName>("paragraph");
	const [rootType, setRootType] =
		useState<keyof typeof rootTypeToRootName>("root");
	const [selectedElementKey, setSelectedElementKey] = useState<NodeKey | null>(
		null,
	);
	const [fontSize, setFontSize] = useState<string>("15px");
	const [fontColor, setFontColor] = useState<string>("#000");
	const [bgColor, setBgColor] = useState<string>("#fff");
	const [fontFamily, setFontFamily] = useState<string>("Arial");
	const [elementFormat, setElementFormat] = useState<ElementFormatType>("left");
	const [isLink, setIsLink] = useState(false);
	const [isBold, setIsBold] = useState(false);
	const [isItalic, setIsItalic] = useState(false);
	const [isUnderline, setIsUnderline] = useState(false);
	const [isStrikethrough, setIsStrikethrough] = useState(false);
	const [isSubscript, setIsSubscript] = useState(false);
	const [isSuperscript, setIsSuperscript] = useState(false);
	const [isCode, setIsCode] = useState(false);
	const [canUndo, setCanUndo] = useState(false);
	const [canRedo, setCanRedo] = useState(false);
	const [modal, showModal] = useModal();
	const [isRTL, setIsRTL] = useState(false);
	const [codeLanguage, setCodeLanguage] = useState<string>("");
	const [isEditable, setIsEditable] = useState(() => editor.isEditable());

	const $updateToolbar = useCallback(() => {
		const selection = $getSelection();
		if ($isRangeSelection(selection)) {
			const anchorNode = selection.anchor.getNode();
			let element =
				anchorNode.getKey() === "root"
					? anchorNode
					: $findMatchingParent(anchorNode, (e) => {
							const parent = e.getParent();
							return parent !== null && $isRootOrShadowRoot(parent);
						});

			if (element === null) {
				element = anchorNode.getTopLevelElementOrThrow();
			}

			const elementKey = element.getKey();
			const elementDOM = activeEditor.getElementByKey(elementKey);

			// Update text format
			setIsBold(selection.hasFormat("bold"));
			setIsItalic(selection.hasFormat("italic"));
			setIsUnderline(selection.hasFormat("underline"));
			setIsStrikethrough(selection.hasFormat("strikethrough"));
			setIsSubscript(selection.hasFormat("subscript"));
			setIsSuperscript(selection.hasFormat("superscript"));
			setIsCode(selection.hasFormat("code"));
			setIsRTL($isParentElementRTL(selection));

			// Update links
			const node = getSelectedNode(selection);
			const parent = node.getParent();
			if ($isLinkNode(parent) || $isLinkNode(node)) {
				setIsLink(true);
			} else {
				setIsLink(false);
			}

			const tableNode = $findMatchingParent(node, $isTableNode);
			if ($isTableNode(tableNode)) {
				setRootType("table");
			} else {
				setRootType("root");
			}

			if (elementDOM !== null) {
				setSelectedElementKey(elementKey);
				if ($isListNode(element)) {
					const parentList = $getNearestNodeOfType<ListNode>(
						anchorNode,
						ListNode,
					);
					const type = parentList
						? parentList.getListType()
						: element.getListType();
					setBlockType(type);
				} else {
					const type = $isHeadingNode(element)
						? element.getTag()
						: element.getType();
					if (type in blockTypeToBlockName) {
						setBlockType(type as keyof typeof blockTypeToBlockName);
					}
					if ($isCodeNode(element)) {
						const language =
							element.getLanguage() as keyof typeof CODE_LANGUAGE_MAP;
						setCodeLanguage(
							language ? CODE_LANGUAGE_MAP[language] || language : "",
						);
						return;
					}
				}
			}
			// Handle buttons
			setFontSize(
				$getSelectionStyleValueForProperty(selection, "font-size", "15px"),
			);
			setFontColor(
				$getSelectionStyleValueForProperty(selection, "color", "#000"),
			);
			setBgColor(
				$getSelectionStyleValueForProperty(
					selection,
					"background-color",
					"#fff",
				),
			);
			setFontFamily(
				$getSelectionStyleValueForProperty(selection, "font-family", "Arial"),
			);
			let matchingParent: LexicalNode | null = null;
			if ($isLinkNode(parent)) {
				// If node is a link, we need to fetch the parent paragraph node to set format
				matchingParent = $findMatchingParent(
					node,
					(parentNode) => $isElementNode(parentNode) && !parentNode.isInline(),
				);
			}

			// If matchingParent is a valid node, pass it's format type
			setElementFormat(
				$isElementNode(matchingParent)
					? matchingParent.getFormatType()
					: $isElementNode(node)
						? node.getFormatType()
						: parent?.getFormatType() || "left",
			);
		}
	}, [activeEditor]);

	useEffect(() => {
		return editor.registerCommand(
			SELECTION_CHANGE_COMMAND,
			(_payload, newEditor) => {
				$updateToolbar();
				setActiveEditor(newEditor);
				return false;
			},
			COMMAND_PRIORITY_CRITICAL,
		);
	}, [editor, $updateToolbar]);

	useEffect(() => {
		return mergeRegister(
			editor.registerEditableListener((editable) => {
				setIsEditable(editable);
			}),
			activeEditor.registerUpdateListener(({ editorState }) => {
				editorState.read(() => {
					$updateToolbar();
				});
			}),
			activeEditor.registerCommand<boolean>(
				CAN_UNDO_COMMAND,
				(payload) => {
					setCanUndo(payload);
					return false;
				},
				COMMAND_PRIORITY_CRITICAL,
			),
			activeEditor.registerCommand<boolean>(
				CAN_REDO_COMMAND,
				(payload) => {
					setCanRedo(payload);
					return false;
				},
				COMMAND_PRIORITY_CRITICAL,
			),
		);
	}, [$updateToolbar, activeEditor, editor]);

	useEffect(() => {
		return activeEditor.registerCommand(
			KEY_MODIFIER_COMMAND,
			(payload) => {
				const event: KeyboardEvent = payload;
				const { code, ctrlKey, metaKey } = event;

				if (code === "KeyK" && (ctrlKey || metaKey)) {
					event.preventDefault();
					let url: string | null;
					if (!isLink) {
						setIsLinkEditMode(true);
						url = sanitizeUrl("https://");
					} else {
						setIsLinkEditMode(false);
						url = null;
					}
					return activeEditor.dispatchCommand(TOGGLE_LINK_COMMAND, url);
				}
				return false;
			},
			COMMAND_PRIORITY_NORMAL,
		);
	}, [activeEditor, isLink, setIsLinkEditMode]);

	const applyStyleText = useCallback(
		(styles: Record<string, string>, skipHistoryStack?: boolean) => {
			activeEditor.update(
				() => {
					const selection = $getSelection();
					if (selection !== null) {
						$patchStyleText(selection, styles);
					}
				},
				skipHistoryStack ? { tag: "historic" } : {},
			);
		},
		[activeEditor],
	);

	const clearFormatting = useCallback(() => {
		activeEditor.update(() => {
			const selection = $getSelection();
			if ($isRangeSelection(selection) || $isTableSelection(selection)) {
				const anchor = selection.anchor;
				const focus = selection.focus;
				const nodes = selection.getNodes();

				if (anchor.key === focus.key && anchor.offset === focus.offset) {
					return;
				}

				nodes.forEach((node, idx) => {
					// We split the first and last node by the selection
					// So that we don't format unselected text inside those nodes
					if ($isTextNode(node)) {
						// Use a separate variable to ensure TS does not lose the refinement
						let textNode = node;
						if (idx === 0 && anchor.offset !== 0) {
							textNode = textNode.splitText(anchor.offset)[1] || textNode;
						}
						if (idx === nodes.length - 1) {
							textNode = textNode.splitText(focus.offset)[0] || textNode;
						}
						/**
						 * If the selected text has one format applied
						 * selecting a portion of the text, could
						 * clear the format to the wrong portion of the text.
						 *
						 * The cleared text is based on the length of the selected text.
						 */
						// We need this in case the selected text only has one format
						const extractedTextNode = selection.extract()[0];
						if (nodes.length === 1 && $isTextNode(extractedTextNode)) {
							textNode = extractedTextNode;
						}

						if (textNode.__style !== "") {
							textNode.setStyle("");
						}
						if (textNode.__format !== 0) {
							textNode.setFormat(0);
							$getNearestBlockElementAncestorOrThrow(textNode).setFormat("");
						}
						// biome-ignore lint/style/noParameterAssign: we need to assign the node to a variable
						node = textNode;
					} else if ($isHeadingNode(node) || $isQuoteNode(node)) {
						node.replace($createParagraphNode(), true);
					} else if ($isDecoratorBlockNode(node)) {
						node.setFormat("");
					}
				});
			}
		});
	}, [activeEditor]);

	const onFontColorSelect = useCallback(
		(value: string, skipHistoryStack: boolean) => {
			applyStyleText({ color: value }, skipHistoryStack);
		},
		[applyStyleText],
	);

	const onBgColorSelect = useCallback(
		(value: string, skipHistoryStack: boolean) => {
			applyStyleText({ "background-color": value }, skipHistoryStack);
		},
		[applyStyleText],
	);

	const insertLink = useCallback(() => {
		if (!isLink) {
			setIsLinkEditMode(true);
			editor.dispatchCommand(TOGGLE_LINK_COMMAND, sanitizeUrl("https://"));
		} else {
			setIsLinkEditMode(false);
			editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
		}
	}, [editor, isLink, setIsLinkEditMode]);

	const onCodeLanguageSelect = useCallback(
		(value: string) => {
			activeEditor.update(() => {
				if (selectedElementKey !== null) {
					const node = $getNodeByKey(selectedElementKey);
					if ($isCodeNode(node)) {
						node.setLanguage(value);
					}
				}
			});
		},
		[activeEditor, selectedElementKey],
	);
	const insertGifOnClick = (payload: InsertImagePayload) => {
		activeEditor.dispatchCommand(INSERT_IMAGE_COMMAND, payload);
	};

	return (
		<div
			id="toolbar"
			className="flex mb-[12px] p-2 border border-divider rounded-lg"
		>
			<Button
				aria-label="Undo"
				isDisabled={!canUndo || !isEditable}
				isIconOnly
				onPress={() => {
					activeEditor.dispatchCommand(UNDO_COMMAND, undefined);
				}}
				size="sm"
				title={IS_APPLE ? "Undo (⌘Z)" : "Undo (Ctrl+Z)"}
				type="button"
				variant="light"
			>
				<UndoIcon size={22} />
			</Button>
			<Button
				aria-label="Redo"
				className="toolbar-item"
				isDisabled={!canRedo || !isEditable}
				isIconOnly
				onPress={() => {
					activeEditor.dispatchCommand(REDO_COMMAND, undefined);
				}}
				size="sm"
				title={IS_APPLE ? "Redo (⌘Y)" : "Redo (Ctrl+Y)"}
				type="button"
				variant="light"
			>
				<RedoIcon size={22} />
			</Button>
			<Divider className="h-8 mx-1" orientation="vertical" />
			{blockType in blockTypeToBlockName && activeEditor === editor && (
				<>
					<BlockFormatDropDown
						disabled={!isEditable}
						blockType={blockType}
						rootType={rootType}
						editor={editor}
					/>
					<Divider className="h-8 mx-1" orientation="vertical" />
				</>
			)}
			{blockType === "code" ? (
				<Dropdown isDisabled={!isEditable} aria-label="Select language">
					<DropdownTrigger>
						<Button
							aria-label="Select language"
							isDisabled={!isEditable}
							size="sm"
							variant="light"
						>
							{getLanguageFriendlyName(codeLanguage)}
						</Button>
					</DropdownTrigger>
					<DropdownMenu aria-label="Select language">
						{CODE_LANGUAGE_OPTIONS.map(([value, name]) => {
							return (
								<DropdownItem
									className={`item ${dropDownActiveClass(
										value === codeLanguage,
									)}`}
									onClick={() => onCodeLanguageSelect(value)}
									key={value}
								>
									<span className="text">{name}</span>
								</DropdownItem>
							);
						})}
					</DropdownMenu>
				</Dropdown>
			) : (
				<>
					<FontDropDown
						isDisabled={!isEditable}
						// eslint-disable-next-line react/style-prop-object
						style="font-family"
						value={fontFamily}
						editor={editor}
					/>
					<Divider className="h-8 mx-1" orientation="vertical" />
					<FontSize
						selectionFontSize={fontSize.slice(0, -2)}
						editor={editor}
						disabled={!isEditable}
					/>
					<Divider className="h-8 mx-1" orientation="vertical" />
					<Button
						aria-label={`Format text as bold. Shortcut: ${
							IS_APPLE ? "⌘B" : "Ctrl+B"
						}`}
						isDisabled={!isEditable}
						isIconOnly
						onClick={() => {
							activeEditor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold");
						}}
						className={cn(isBold && "bg-blue-50")}
						title={IS_APPLE ? "Bold (⌘B)" : "Bold (Ctrl+B)"}
						size="sm"
						type="button"
						variant="light"
					>
						<BoldIcon size={20} />
					</Button>
					<Button
						isDisabled={!isEditable}
						isIconOnly
						size="sm"
						variant="light"
						onClick={() => {
							activeEditor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic");
						}}
						className={cn(isItalic && "bg-blue-50")}
						title={IS_APPLE ? "Italic (⌘I)" : "Italic (Ctrl+I)"}
						type="button"
						aria-label={`Format text as italics. Shortcut: ${
							IS_APPLE ? "⌘I" : "Ctrl+I"
						}`}
					>
						<ItalicIcon size={20} />
					</Button>
					<Button
						isDisabled={!isEditable}
						isIconOnly
						size="sm"
						variant="light"
						onClick={() => {
							activeEditor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline");
						}}
						className={`toolbar-item spaced ${isUnderline ? "active" : ""}`}
						title={IS_APPLE ? "Underline (⌘U)" : "Underline (Ctrl+U)"}
						type="button"
						aria-label={`Format text to underlined. Shortcut: ${
							IS_APPLE ? "⌘U" : "Ctrl+U"
						}`}
					>
						<UnderlineIcon size={20} />
					</Button>
					<Button
						isDisabled={!isEditable}
						isIconOnly
						size="sm"
						variant="light"
						onClick={() => {
							activeEditor.dispatchCommand(FORMAT_TEXT_COMMAND, "code");
						}}
						className={cn(isCode && "bg-blue-50")}
						title="Insert code block"
						type="button"
						aria-label="Insert code block"
					>
						<CodeIcon size={20} />
					</Button>
					<Button
						isDisabled={!isEditable}
						isIconOnly
						size="sm"
						variant="light"
						onClick={insertLink}
						className={cn(isLink && "bg-blue-50")}
						aria-label="Insert link"
						title="Insert link"
						type="button"
					>
						<LinkIcon size={20} />
					</Button>
					<DropdownColorPicker
						disabled={!isEditable}
						buttonClassName="toolbar-item color-picker"
						buttonAriaLabel="Formatting text color"
						buttonIconClassName="icon font-color"
						color={fontColor}
						onChange={onFontColorSelect}
						title="text color"
					/>
					<DropdownColorPicker
						disabled={!isEditable}
						buttonClassName="toolbar-item color-picker"
						buttonAriaLabel="Formatting background color"
						buttonIconClassName="icon bg-color"
						color={bgColor}
						onChange={onBgColorSelect}
						title="bg color"
					/>
					<Dropdown isDisabled={!isEditable}>
						<DropdownTrigger>
							<Button
								aria-label="Formatting options for additional text styles"
								isDisabled={!isEditable}
								isIconOnly
								size="sm"
								variant="light"
							>
								<LetterCaseIcon size={20} />
							</Button>
						</DropdownTrigger>
						<DropdownMenu aria-label="Formatting options for text style">
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(
										FORMAT_TEXT_COMMAND,
										"strikethrough",
									);
								}}
								className={cn(isStrikethrough && "bg-blue-50")}
								title="Strikethrough"
								aria-label="Format text with a strikethrough"
								startContent={<StrikethroughIcon />}
							>
								Strikethrough
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(
										FORMAT_TEXT_COMMAND,
										"subscript",
									);
								}}
								className={cn(isSubscript && "bg-blue-50")}
								title="Subscript"
								aria-label="Format text with a subscript"
								startContent={<SubscriptIcon />}
							>
								Subscript
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(
										FORMAT_TEXT_COMMAND,
										"superscript",
									);
								}}
								className={cn(isSuperscript && "bg-blue-50")}
								title="Superscript"
								aria-label="Format text with a superscript"
								startContent={<SuperscriptIcon />}
							>
								Superscript
							</DropdownItem>
							<DropdownItem
								onClick={clearFormatting}
								className="item"
								title="Clear text formatting"
								aria-label="Clear all text formatting"
								startContent={<ClearFormattingIcon />}
							>
								Clear Formatting
							</DropdownItem>
						</DropdownMenu>
					</Dropdown>
					<Divider className="h-8 mx-1" orientation="vertical" />
					<Dropdown isDisabled={!isEditable}>
						<DropdownTrigger>
							<Button
								aria-label="Insert specialized editor node"
								isDisabled={!isEditable}
								isIconOnly
								size="sm"
								variant="light"
							>
								<AddIcon size={20} />
							</Button>
						</DropdownTrigger>
						<DropdownMenu aria-label="Insert specialized editor node">
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(
										INSERT_HORIZONTAL_RULE_COMMAND,
										undefined,
									);
								}}
								startContent={<HorizontalRuleIcon size={20} />}
							>
								Horizontal Rule
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(INSERT_PAGE_BREAK, undefined);
								}}
								className="item"
								startContent={<PageBreakIcon size={20} />}
							>
								Page Break
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Image", (onClose) => (
										<InsertImageDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<ImageIcon size={20} />}
							>
								Image
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Inline Image", (onClose) => (
										<InsertInlineImageDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<ImageIcon size={20} />}
							>
								Inline Image
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									activeEditor.dispatchCommand(
										INSERT_EXCALIDRAW_COMMAND,
										undefined,
									);
								}}
								startContent={<DiagramIcon />}
							>
								Excalidraw
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Table", (onClose) => (
										<InsertTableDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<TableIcon size={20} />}
							>
								Table
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Poll", (onClose) => (
										<InsertPollDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<CheckListIcon size={20} />}
							>
								Poll
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Columns Layout", (onClose) => (
										<InsertLayoutDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<ColumnsIcon size={20} />}
							>
								Columns Layout
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									showModal("Insert Equation", (onClose) => (
										<InsertEquationDialog
											activeEditor={activeEditor}
											onClose={onClose}
										/>
									));
								}}
								startContent={<EquationIcon size={20} />}
							>
								Equation
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									editor.update(() => {
										const root = $getRoot();
										const stickyNode = $createStickyNode(0, 0);
										root.append(stickyNode);
									});
								}}
								startContent={<StickyIcon size={20} />}
							>
								Sticky Note
							</DropdownItem>
							<DropdownItem
								onClick={() => {
									editor.dispatchCommand(INSERT_COLLAPSIBLE_COMMAND, undefined);
								}}
								startContent={<CaretRightIcon size={20} />}
							>
								Collapsible container
							</DropdownItem>
							<DropdownSection>
								{EmbedConfigs.map((embedConfig) => (
									<DropdownItem
										key={embedConfig.type}
										onClick={() => {
											activeEditor.dispatchCommand(
												INSERT_EMBED_COMMAND,
												embedConfig.type,
											);
										}}
										startContent={embedConfig.icon}
									>
										{embedConfig.contentName}
									</DropdownItem>
								))}
							</DropdownSection>
						</DropdownMenu>
					</Dropdown>
				</>
			)}
			<Divider className="h-8 mx-1" orientation="vertical" />
			<ElementFormatDropdown
				isDisabled={!isEditable}
				value={elementFormat}
				editor={editor}
				isRTL={isRTL}
			/>

			{modal}
		</div>
	);
}
