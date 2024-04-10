import { BlockNoteEditor } from '@blocknote/core'
import { BlockNoteView, useCreateBlockNote } from '@blocknote/react'
import '@blocknote/react/style.css'
import './page.css'
import cx from 'classix'
import {
  LoaderFunctionArgs,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import {
  TbEdit as EditIcon,
  TbEditOff as EditOffIcon,
  TbDeviceFloppy as SaveIcon,
  TbViewportNarrow as ViewportNarrowIcon,
  TbViewportWide as ViewportWideIcon,
} from 'react-icons/tb'
import {
  Page as PageType,
  pageQuery,
  uploadFile,
  useFetchPage,
  useFetchPages,
  useUpdatePage,
  useUpdatePageMeta,
} from '../api'
import Breadcrumbs from '../components/Breadcrumbs'

// import './page.css'
import type { RouteItem } from '../components/Sidebar'
import { QueryClient } from '@tanstack/react-query'
import { Button, Chip } from '@nextui-org/react'

export const loader =
  (queryClient: QueryClient) =>
  async ({ params }: LoaderFunctionArgs) => {
    const query = pageQuery(params?.pageId ?? '')

    return (
      queryClient.getQueryData(query.queryKey) ??
      (await queryClient.fetchQuery(query))
    )
  }

const HOUR_IN_MILLISCONDS = 1000 * 60 * 60
export default function Page() {
  const { pageId } = useParams()
  const pageFromLocalStorage = getPageFromLocalStorage(pageId)
  const { data } = useFetchPage(pageId ?? '')
  const page = data as PageType
  const [searchParams, setSearchParams] = useSearchParams()
  const [isEditable, setIsEditable] = useState(false)
  const pageTitleRef = useRef<HTMLTextAreaElement>(null)
  const pageReloadRef = useRef<Date>(new Date())
  const editor: BlockNoteEditor = useCreateBlockNote({
    uploadFile: uploadFile,
  })
  const { updatePage } = useUpdatePage({
    //! update pages after saving
    onError: (error) => console.error(`Error while saving:`, error),
    onSuccess: (data, variables, context) => {
      if (data) {
        console.log('Successfully saved', data, variables, context)
      }
    },
  })
  const { updatePageMeta } = useUpdatePageMeta({
    onError: (error) =>
      console.error(`Error while saving page meta ${error.message}`),
  })

  const [width, _setWidth] = useState(page?.width ?? 'standard')
  const setWidth = (width: 'wide' | 'standard') => {
    _setWidth(width)
    //@ts-ignore
    updatePageMeta({ id: page?.id ?? 0, width: width })
  }

  /**
   * Compute breadcrumbs
   */
  const { data: pages } = useFetchPages()
  const breadcrumbs: RouteItem[] = useMemo(() => {
    function createBreadcrumbs(pageId: number): RouteItem[] {
      const page = pages?.find((p) => p?.id === pageId)
      if (page?.isOverview) {
        return [
          {
            id: page.id.toString(),
            path: `/page/${page.id}`,
            title: page.wikispace?.name ?? page?.title ?? '',
          },
        ]
      }
      if (!page?.parentId) {
        return [
          {
            id: page?.id.toString() ?? '',
            path: `/page/${page?.id}`,
            title: page?.title ?? '',
          },
        ]
      }
      if (page?.parentId) {
        return [
          ...createBreadcrumbs(page?.parentId),
          {
            id: page?.id.toString(),
            path: `/page/${page?.id}`,
            title: page?.title ?? '',
          },
        ]
      }
      return []
    }

    // Show the space name
    if (page?.isOverview && pages) {
      return createBreadcrumbs(page?.id)
    }
    // Show the title
    if (page?.parentId && pages) {
      return createBreadcrumbs(page.parentId)
    }
    return []
  }, [page, pages])

  const handleEditPageTitle = useCallback(
    (_: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (pageTitleRef.current) {
        // We need to reset the height momentarily to get the correct scrollHeight for the textarea
        pageTitleRef.current.style['height'] = '0px'
        const scrollHeight = pageTitleRef.current.scrollHeight

        // We then set the height directly, outside of the render loop
        // Trying to set this with state or a ref will product an incorrect value.
        pageTitleRef.current.style.height = scrollHeight + 'px'
      }
    },
    [pageTitleRef]
  )

  const handleEditPage = useCallback(() => {
    setIsEditable(true)
    editor.isEditable = true
    editor?.focus()
    editor._tiptapEditor.commands.scrollIntoView()
  }, [editor, setIsEditable])

  const handleBackupPage = useCallback(async () => {
    console.log('handleBackupPage')
    const body = await editor.blocksToHTMLLossy()
    localStorage.setItem(
      createLocalStorageKey(pageId),
      JSON.stringify({
        body,
        title: pageTitleRef.current?.value ?? '',
      })
    )
    console.log('isEditable', isEditable)
    if (isEditable) {
      //@ts-ignore
      setSearchParams('edit', null)
    }
    // reload page to get new nonce
    // window.location.reload()
  }, [editor, pageId, isEditable, setSearchParams])

  const handleSavePage = useCallback(async () => {
    setIsEditable(false)
    editor.isEditable = false
    const body = await editor.blocksToHTMLLossy()
    //@ts-ignore
    updatePage({
      id: parseInt(pageId!),
      body,
      title: pageTitleRef.current?.value ?? '',
    })
  }, [editor, pageId, updatePage])

  /**
   * Set the contentent of the editor
   */
  useEffect(() => {
    if (page && editor) {
      const fn = async () => {
        const pageFromLocalStorage = getPageFromLocalStorage(page.id.toString())
        const contentBlocks = await editor.tryParseHTMLToBlocks(
          pageFromLocalStorage?.body ?? page.body
        )

        editor.replaceBlocks(editor.document, contentBlocks)
        _setWidth(page.width)
        editor.isEditable = false
      }
      setTimeout(fn, 0)
    }
  }, [page, editor])

  /**
   * Define HotKeys for page
   */
  useHotkeys(
    'e',
    (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      handleEditPage()
    },
    [handleEditPage, isEditable]
  )
  useHotkeys(
    `ctrl+s`,
    (ev) => {
      if (isEditable) {
        ev.stopPropagation()
        handleSavePage()
      }
    },
    { enableOnContentEditable: true, preventDefault: true },
    [handleSavePage, isEditable]
  )

  /**
   * Set the initial editor state based on the URL
   */
  useEffect(() => {
    const hasEditParam = searchParams.has('edit')
    if (hasEditParam && !isEditable) {
      const fn = () => {
        handleEditPage()
        searchParams.delete('edit')
        setSearchParams(searchParams)
      }
      setTimeout(fn, 10)
    }
  }, [handleEditPage, isEditable, searchParams, setSearchParams])

  /**
   * Set the initial editor state based on the local storage and delete the local storage if present
   */
  useEffect(() => {
    const pageFromLocalStorage = JSON.parse(
      localStorage.getItem(`[page, ${pageId}]`) ?? 'null'
    )
    if (pageFromLocalStorage) {
      localStorage.removeItem(`[page, ${pageId}]`)
    }
  }, [handleEditPage, isEditable, pageId])

  /**
   * Set the automatic page reload, because the WordPress nonce is only valid for 12 - 24 hours.
   */
  useEffect(() => {
    const initialLoadDate = new Date()
    const checkAge = () => {
      if (pageReloadRef.current) {
        const currentDate = new Date()
        const diffInMilliseconds =
          currentDate.getTime() - pageReloadRef.current.getTime()
        const diffInHours = diffInMilliseconds / HOUR_IN_MILLISCONDS
        // Reload the page every 12 hours because the WordPress nonce is only guaranteed to be valid for 12 hours
        if (diffInHours > 12) {
          // save page to localstorage and reload storage
          handleBackupPage()
        }
      }
    }
    pageReloadRef.current = initialLoadDate
    const intervalId = setInterval(checkAge, HOUR_IN_MILLISCONDS)
    window.addEventListener('focus', checkAge)

    return () => {
      clearInterval(intervalId)
      window.removeEventListener('focus', checkAge)
    }
  }, [page, editor, handleBackupPage])

  return (
    <article
      className="no-bg-scrollbar pb-4 w-screen lg:w-auto"
      id="scrollwrapper"
      key={pageId}
      style={{ height: 'calc(100vh - 4rem - 2rem)', overflowY: 'auto' }}
    >
      <div
        className={cx(
          'mx-auto max-w-full',
          width === 'wide' ? 'w-full' : 'w-[44rem]'
        )}
      >
        <div className="flex h-8 items-center justify-between">
          <div className="flex gap-2 items-center">
            <Breadcrumbs
              breadcrumbs={[
                ...breadcrumbs,
                {
                  title: pageFromLocalStorage?.title ?? page.title,
                  id: page.id.toString(),
                  path: `/page/${page.id}`,
                },
              ]}
              className="pl-6"
            />
            {isEditable && (
              <Chip color="success" variant="flat">
                Edit Mode
              </Chip>
            )}
          </div>
          {isEditable ? (
            <div className="flex gap-1">
              <Button
                aria-label="Revert page without saving"
                isIconOnly
                onPress={() => {
                  width === 'standard' ? setWidth('wide') : setWidth('standard')
                }}
                size="sm"
                variant="light"
              >
                {width === 'wide' ? (
                  <ViewportNarrowIcon size={22} strokeWidth={1} />
                ) : (
                  <ViewportWideIcon size={22} strokeWidth={1} />
                )}
              </Button>
              <Button
                aria-label="Revert page without saving"
                isIconOnly
                onPress={() => {
                  setIsEditable(false)
                  editor.isEditable = false
                }}
                size="sm"
                variant="light"
              >
                <EditOffIcon size={22} strokeWidth={1} />
              </Button>
              <Button
                aria-label="Save page"
                isIconOnly
                onPress={handleSavePage}
                size="sm"
                title="Save Page (Ctrl+S)"
                variant="light"
              >
                <SaveIcon size={22} strokeWidth={1} />
              </Button>
            </div>
          ) : (
            <div>
              <Button
                aria-label="Edit page"
                isIconOnly
                onPress={handleEditPage}
                size="sm"
                title="Edit page (e)"
                variant="light"
              >
                <EditIcon size={22} strokeWidth={1} />
              </Button>
            </div>
          )}
        </div>
        <h1 className="mt-0 break-words text-5xl leading-tight pl-6">
          <textarea
            className={
              'bg-transparent border-none flex-1 overflow-hidden py-0 resize-none w-full focus:border-none focus:shadow-none focus:outline-none focus:ring-transparent'
            }
            onChange={handleEditPageTitle}
            ref={pageTitleRef}
            defaultValue={pageFromLocalStorage?.title ?? page.title}
            rows={1}
            placeholder="Untitled Page"
            disabled={!isEditable}
          />
        </h1>

        <BlockNoteView editor={editor} className="pl-6" />
        <div className="pl-6" id="page-footer">
          <div className="text-default-500 text-sm">
            Last updated on{' '}
            {new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(
              new Date(page.modified)
            )}
          </div>
        </div>
        {/* //? Tags */}
      </div>
    </article>
  )
}
function createLocalStorageKey(pageId: string | undefined): string {
  return `['page', ${pageId}]`
}

function getPageFromLocalStorage(pageId: string | undefined) {
  return JSON.parse(
    localStorage.getItem(createLocalStorageKey(pageId)) ?? 'null'
  )
}
