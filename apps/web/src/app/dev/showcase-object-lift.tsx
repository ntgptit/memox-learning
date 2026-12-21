import type { ReactNode } from 'react'

import { ClassTicket, DeckCover, DeckCoverCaption, DeckCoverThumb, ExamPaper, ObjectCompact, StoryBook, StoryBookCaption, StudyCard, StudyCardDeck, StudyCardFooter, StudyCardHeader, StudyCardReading, StudyCardWord } from '@/shared/ui'

import { Sample, ShowcaseSection } from './showcase-section'

const STATES = [
  { id: 'rest', label: 'nghỉ', preview: undefined },
  { id: 'hover', label: 'hover (nhấc)', preview: 'hover' },
  { id: 'active', label: 'press (hạ)', preview: 'active hover' },
] as const

const OPTIONS = ['가는데', '가려고', '가거나', '가더니'] as const

function States({ label, children }: { label: string; children: () => ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground type-label">{label}</p>
      <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
        {STATES.map((state) => (
          <Sample key={state.id} label={state.label} className="min-w-0 *:block">
            <div data-preview={state.preview}>{children()}</div>
          </Sample>
        ))}
      </div>
    </div>
  )
}

function Card() {
  return (
    <StudyCard size="small">
      <StudyCardHeader>
        <StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck>
      </StudyCardHeader>
      <StudyCardWord lang="ko">국수</StudyCardWord>
      <StudyCardReading>guk-su</StudyCardReading>
      <StudyCardFooter>
        <span className="text-object-muted-foreground">Nhớ nghĩa không?</span>
      </StudyCardFooter>
    </StudyCard>
  )
}

function Deck() {
  return (
    <div className="flex w-40 flex-col md:w-56">
      <DeckCover pair="KO → VI" illustration={{ key: 2, seed: 'lift-deck' }} />
      <DeckCoverCaption name="Món ăn Hàn Quốc" summary="12 thẻ, 6 cần ôn" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
    </div>
  )
}

function Book() {
  return (
    <div className="flex w-30 flex-col md:w-40">
      <StoryBook binding="paperback" title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" />
      <StoryBookCaption title="Tấm vé đi Gangneung" progressLabel="Chương 3 trên 12" progressPercent={25} />
    </div>
  )
}

function Paper() {
  return (
    <ObjectCompact fit="upright">
      <ExamPaper size="md" format="TOPIK II" heading="제96회 듣기" question={{ number: '1', text: '다음을 듣고 가장 알맞은 그림을 고르십시오.' }} options={OPTIONS} selected={2} lang="ko" label="TOPIK II, câu 1" />
    </ObjectCompact>
  )
}

function Ticket() {
  return (
    <div className="w-64 md:w-110">
      <ClassTicket code="2A" name="Lớp Sơ cấp 2A" meta="Cô Lan, 18 học viên" task={<span>Bài giao: Đề luyện tập 05</span>} />
    </div>
  )
}

function Matrix() {
  return (
    <div className="flex flex-col gap-10">
      <States label="StudyCard small, chồng hai thẻ sau">{() => <Card />}</States>
      <States label="DeckCover tile (bìa ba lớp) và DeckCoverThumb">
        {() => (
          <div className="flex items-start gap-4">
            <Deck />
            <DeckCoverThumb illustration={{ seed: 'deck-1' }} />
          </div>
        )}
      </States>
      <States label="StoryBook m (gáy, rãnh gấp, mép giấy, thanh đọc đào)">{() => <Book />}</States>
      <States label="ExamPaper md, chọn ③ (điện thoại: cỡ gọn ObjectCompact)">
        {() => <Paper />}
      </States>
      <States label="ClassTicket (khía trong suốt, cuống vé)">
        {() => <Ticket />}
      </States>
    </div>
  )
}

export function ShowcaseObjectLift() {
  return (
    <ShowcaseSection
      id="object-lift"
      title="Vật thể: nghỉ, nhấc, hạ (29.3)"
      note="Bốn vật thể trụ cột và bìa bộ thẻ ở ba trạng thái. Nhấc khi thẻ cha (liên kết, nhãn) được hover hoặc focus, hạ khi nhấn; dịch chuyển chỉ khi motion-safe, bóng đổi ở mọi chế độ. Bản xem trước dùng data-preview."
    >
      <div className="flex flex-col gap-12">
        <Matrix />
        <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
          <Sample label="StudyCard laptop & compact, nhấc" className="items-end gap-8">
            <div data-preview="hover">
              <StudyCard size="laptop">
                <StudyCardHeader>
                  <StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck>
                </StudyCardHeader>
                <StudyCardWord lang="ko">국수</StudyCardWord>
                <StudyCardReading>guk-su</StudyCardReading>
                <StudyCardFooter>
                  <span className="text-object-muted-foreground">Nhớ nghĩa không?</span>
                </StudyCardFooter>
              </StudyCard>
            </div>
            <div data-preview="hover">
              <StudyCard size="compact">
                <StudyCardWord lang="ko">국수</StudyCardWord>
              </StudyCard>
            </div>
            <div data-preview="hover">
              <ExamPaper size="xs" selected={2} lang="ko" label="Tờ đề TOPIK II thu gọn" />
            </div>
          </Sample>
          <Sample label="DeckCover hero, nhấc" className="w-full max-w-110 *:block">
            <div data-preview="hover">
              <DeckCover size="hero" pair="KO → VI" illustration={{ seed: 'deck-hero' }} />
            </div>
          </Sample>
          <Sample label="StoryBook l, nhấc" className="*:block">
            <div data-preview="hover">
              <StoryBook title="할머니의 찻집에서 보낸 마지막 여름 이야기" titleLang="ko" level="Trung cấp 1" size="l" />
            </div>
          </Sample>
          <Sample label="StoryBook s (đầu hàng, không nhấc)">
            <StoryBook binding="tome" title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" />
          </Sample>
        </div>
        <Sample label="Trên nền tối: giấy vật thể vẫn sáng, bóng sâu hơn" className="w-full *:block">
          <div className="dark rounded-4xl bg-background px-2 py-6 text-foreground md:p-6">
            <Matrix />
          </div>
        </Sample>
      </div>
    </ShowcaseSection>
  )
}
