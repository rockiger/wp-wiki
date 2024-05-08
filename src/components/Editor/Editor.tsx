import { LexicalComposer } from '@lexical/react/LexicalComposer'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import LexicalErrorBoundary from '@lexical/react/LexicalErrorBoundary'
import { HeadingNode, QuoteNode } from '@lexical/rich-text'
import { ListNode, ListItemNode } from '@lexical/list'
import { LinkNode } from '@lexical/link'
import { CodeNode } from '@lexical/code'
import { TRANSFORMERS } from '@lexical/markdown'
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin'
import { LoadingPlugin } from './LoadingPlugin'
import { SavingPlugin } from './SavingPlugin'
import ToolbarPlugin from './plugins/ToolbarPlugin'
import { useState } from 'react'

type LexicalEditorProps = {
  config: Parameters<typeof LexicalComposer>['0']['initialConfig']
  html: string
  handleSave: (html: string) => void
}

export function LexicalEditor(props: LexicalEditorProps) {
  const [isLinkEditMode, setIsLinkEditMode] = useState(false)
  return (
    <LexicalComposer initialConfig={props.config}>
      <ToolbarPlugin setIsLinkEditMode={setIsLinkEditMode} />
      <RichTextPlugin
        contentEditable={<ContentEditable />}
        placeholder={<Placeholder />}
        ErrorBoundary={LexicalErrorBoundary}
      />
      <HistoryPlugin />
      <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
      <LoadingPlugin html={props.html} />
      <SavingPlugin handleSave={props.handleSave} />
    </LexicalComposer>
  )
}

const Placeholder = () => {
  return (
    <div className="absolute top-[1.125rem] left-[1.125rem] opacity-50">
      Start writing...
    </div>
  )
}

export function Editor({
  html,
  handleSave,
}: {
  html: string
  handleSave: (html: string) => void
}) {
  return (
    <div
      id="editor-wrapper"
      className={
        'relative prose prose-slate prose-p:my-0 prose-headings:mb-4 prose-headings:mt-2'
      }
    >
      <LexicalEditor
        config={{
          namespace: 'lexical-editor',
          nodes: [
            CodeNode,
            HeadingNode,
            LinkNode,
            ListNode,
            ListItemNode,
            QuoteNode,
          ],
          theme: {
            root: 'p-4 border-slate-500 border-2 rounded h-full min-h-[200px] focus:outline-none focus-visible:border-black',
            link: 'cursor-pointer',
            text: {
              bold: 'font-semibold',
              underline: 'underline',
              italic: 'italic',
              strikethrough: 'line-through',
              underlineStrikethrough: 'underlined-line-through',
            },
          },
          onError: (error) => {
            console.log(error)
          },
        }}
        html={html}
        handleSave={handleSave}
      />
    </div>
  )
}
