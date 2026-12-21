import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { EbookReaderNotices } from './ebook-reader-notices'

describe('EbookReaderNotices', () => {
  it('asks for a newer app when a block kind is unknown', () => {
    const { container } = renderWithIntl(<EbookReaderNotices templateOutdated={false} unsupportedBlockCount={1} brokenBlockCount={0} />)
    expect(container.querySelector('[data-reader-notice=""]')?.textContent).toBe('Có 1 phần của bài cần ứng dụng mới hơn để hiển thị.')
    expect(container.querySelector('[data-reader-notice="broken"]')).toBeNull()
  })

  it('says the part has an error and was reported when a known block fails the schema', () => {
    const { container } = renderWithIntl(<EbookReaderNotices templateOutdated={false} unsupportedBlockCount={0} brokenBlockCount={1} />)
    expect(container.querySelector('[data-reader-notice="broken"]')?.textContent).toBe(
      'Một phần nội dung của chương này đang lỗi và đã được ghi lại để sửa. Bạn vẫn đọc được phần còn lại.',
    )
    expect(container.querySelector('[data-reader-notice=""]')).toBeNull()
    expect(container.querySelector('button, a')).toBeNull()
  })

  it('shows no notice when nothing was replaced', () => {
    const { container } = renderWithIntl(<EbookReaderNotices templateOutdated={false} unsupportedBlockCount={0} brokenBlockCount={0} />)
    expect(container.querySelector('[data-reader-notice]')).toBeNull()
  })
})
