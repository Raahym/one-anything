import type { Metadata } from 'next'
import NoteView from './note-view'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  return { title: `Note ${id}` }
}

export default async function NotePage({ params }: Props) {
  const { id } = await params
  return <NoteView id={id} />
}
