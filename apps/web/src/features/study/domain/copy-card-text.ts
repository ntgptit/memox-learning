export interface CardFaceText {
  text: string
  transcription?: string
  comment?: string
}

function faceText({ text, transcription, comment }: CardFaceText): string {
  return `${text}${transcription ? `(${transcription})` : ''}${comment ? `[${comment}]` : ''}`
}

export function copyCardText(front: CardFaceText, back: CardFaceText): string {
  return `${faceText(front)},\n${faceText(back)}`
}
