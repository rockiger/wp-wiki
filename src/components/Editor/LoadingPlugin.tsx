import { $generateNodesFromDOM } from '@lexical/html'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { $getRoot, CLEAR_HISTORY_COMMAND, CLEAR_EDITOR_COMMAND } from 'lexical'
import { useEffect, useRef } from 'react'

interface Props {
  html: string
}

export function LoadingPlugin({ html }: Props) {
  const [editor] = useLexicalComposerContext()
  const isLoaded = useRef<boolean>(false)

  useEffect(() => {
    if (typeof html === 'string' && !isLoaded.current) {
      isLoaded.current = true
      // Restore from HTML (Quilljs legacy)
      editor.update(() => {
        const parser = new DOMParser()
        const dom = parser.parseFromString(html, 'text/html')
        const nodes = $generateNodesFromDOM(editor, dom)

        console.log('nodes', dom)

        // Clear editor
        $getRoot().clear()
        const selection = $getRoot().select()
        selection.insertNodes(nodes)

        editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return null
}
