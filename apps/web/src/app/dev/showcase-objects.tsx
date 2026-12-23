import { RefreshCwIcon, Volume2Icon } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarGroup } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SRS_BOX_POSITIONS, summarizeSrsBox } from '@/features/srs'
import {
  ClassTicket,
  DeckCover,
  DeckCoverCaption,
  DeckCoverThumb,
  ExamPaper,
  CaptionedBoxMeter,
  Illustration,
  BoxMeter,
  SrsMaturityBadge,
  MiniKey,
  MiniSheet,
  MiniTrophy,
  ObjectCompact,
  ProgressRing,
  StoryBook,
  StoryBookCaption,
  StreakDay,
  StreakIcon,
  DaypartIcon,
  StudyCard,
  StudyCardDeck,
  StudyCardFooter,
  StudyCardHeader,
  StudyCardReading,
  StudyCardWord,
} from '@/shared/ui'

import noodles from './assets/noodles.png'
import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection } from './showcase-section'

const OPTIONS = ['가는데', '가려고', '가거나', '가더니'] as const
const EBOOK_SAMPLES = [
  { label: 'Ebook Sơ cấp (gáy Sage, 1 nấc)', title: '한국어 첫걸음 문법', level: 'Sơ cấp 1', series: 'LEVEL 1', caption: 'Ngữ pháp nhập môn', progress: 'Chương 2 trên 10', percent: 20 },
  { label: 'Ebook Trung cấp (gáy Terracotta, 2 nấc)', title: '실전 한국어 회화와 표현', level: 'Trung cấp 2', series: 'LEVEL 2', caption: 'Hội thoại thực chiến', progress: 'Chương 6 trên 12', percent: 50 },
  { label: 'Ebook Cao cấp (gáy Navy chỉ đồng, 3 nấc)', title: '학술 읽기 및 고급 논술', level: 'Cao cấp', series: 'LEVEL 3', caption: 'Đọc học thuật & Nghị luận', progress: '14 chương, cao cấp' },
  { label: 'Ebook TOPIK (gáy Đỏ rượu kẻ đôi)', title: 'TOPIK II 쓰기 핵심 전략', level: 'TOPIK II', series: 'TOPIK II', caption: 'Chiến lược Viết câu 53–54', progress: 'Đã đọc hết', percent: 100 },
] as const
const STORY_SAMPLES = [
  { binding: 'tome', label: 'StoryBook · 1. Classic Tome', title: '할머니의 찻집', level: 'Trung cấp 1', caption: 'Tiệm trà của bà', progress: '15 chương, trung cấp 1' },
  { binding: 'paperback', label: 'StoryBook · 2. Cloth Paperback', title: '강릉행 기차표', level: 'Sơ cấp 2', caption: 'Tấm vé đi Gangneung', progress: 'Chương 3 trên 12', percent: 25 },
  { binding: 'journal', label: 'StoryBook · 3. Stitched Journal', title: '서울의 아침 시장', level: 'Sơ cấp 1', caption: 'Chợ sáng Seoul', progress: 'Đã đọc hết', percent: 100 },
  { binding: 'stab', label: 'StoryBook · 4. Thread-Bound 선장본', title: '세 번째 나무 문', level: 'Trung cấp 2', caption: 'Cánh cửa thứ ba', progress: 'Chương 6 trên 20', percent: 30 },
  { binding: 'obi', label: 'StoryBook · 5. Obi Belly-Band', title: '한강 밤산책 이야기', level: 'Sơ cấp 2', caption: 'Đêm dạo bước sông Hàn', progress: '8 chương, sơ cấp 2' },
  { binding: 'slipcase', label: 'StoryBook · 6. Slipcase', title: '도서관의 비밀 기록', level: 'Cao cấp', caption: 'Bí mật thư viện', progress: '14 chương, cao cấp' },
] as const

function HeroCard({ deck = 'Món ăn Hàn Quốc', word = '국수', lang = 'ko', reading = 'guk-su' }: { deck?: string; word?: string; lang?: string; reading?: string }) {
  return (
    <StudyCard size="hero">
      <StudyCardHeader>
        <StudyCardDeck>{deck}</StudyCardDeck>
        <Button variant="secondary" size="icon" aria-label={SAMPLE.tooltip}>
          <Volume2Icon />
        </Button>
      </StudyCardHeader>
      <StudyCardWord lang={lang}>{word}</StudyCardWord>
      <StudyCardReading>{reading}</StudyCardReading>
      <StudyCardFooter>
        <span className="truncate text-object-muted-foreground">Bạn còn nhớ nghĩa không?</span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-link type-label">
          <RefreshCwIcon aria-hidden="true" className="size-4.5" />
          Lật thẻ
        </span>
      </StudyCardFooter>
    </StudyCard>
  )
}

function Ticket({ ground, long }: { ground: 'background' | 'muted'; long?: boolean }) {
  return (
    <ClassTicket
      code={long ? 'T3' : '2A'}
      name={long ? 'Luyện thi TOPIK II tối thứ Ba và thứ Năm, nhóm nâng cao' : 'Lớp Sơ cấp 2A'}
      meta={long ? 'Thầy Minh, 24 học viên' : 'Cô Lan, 18 học viên'}
      ground={ground}
      people={
        <AvatarGroup>
          {['H', 'T', 'N', 'Q'].map((letter) => (
            <Avatar key={letter}>
              <AvatarFallback>{letter}</AvatarFallback>
            </Avatar>
          ))}
        </AvatarGroup>
      }
      task={
        <>
          <span>
            Bài giao: <b className="text-object-foreground">Đề luyện tập 05, phần Đọc</b>
          </span>
          <Badge variant="secondary">Hạn 21:00 hôm nay</Badge>
        </>
      }
    />
  )
}

export function ShowcaseObjects() {
  return (
    <ShowcaseSection
      id="objects"
      title="Vật thể"
      note="shared/ui/objects và shared/ui/illustration (24.2a). Giấy sáng ở cả chế độ tối (scheme-paper, SC12); chữ trên vật thể không tính vào bốn cỡ chữ (data-object). Mọi chữ do màn truyền vào."
    >
      <div className="flex flex-col gap-12">
        <div className="flex flex-wrap items-start gap-x-14 gap-y-12">
          <Sample label="StudyCard hero, chồng hai thẻ sau" className="gap-10">
            <HeroCard />
          </Sample>
          <Sample label="StudyCard hero, từ tiếng Anh vừa (thu cỡ cho vừa) và tên bộ dài (một dòng)" className="gap-10">
            <HeroCard deck="Từ vựng TOPIK II chủ đề kinh tế, xã hội và văn hoá nâng cao" word="negotiate" lang="en" reading="/nɪˈɡoʊʃieɪt/" />
          </Sample>
          <Sample label="StudyCard small, nằm phẳng">
            <StudyCard size="small" stacked={false}>
              <StudyCardHeader><StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck></StudyCardHeader>
              <StudyCardWord lang="ko">국수</StudyCardWord>
              <StudyCardReading>guk-su</StudyCardReading>
              <StudyCardFooter><span className="text-object-muted-foreground">Nhớ nghĩa không?</span></StudyCardFooter>
            </StudyCard>
          </Sample>
          <Sample label="StudyCard laptop (Hero gọn 1280–1366×768)">
            <StudyCard size="laptop">
              <StudyCardHeader><StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck></StudyCardHeader>
              <StudyCardWord lang="ko">국수</StudyCardWord>
              <StudyCardReading>guk-su</StudyCardReading>
              <StudyCardFooter><span className="text-object-muted-foreground">Nhớ nghĩa không?</span></StudyCardFooter>
            </StudyCard>
          </Sample>
          <Sample label="StudyCard compact (1:1 khe di động, một từ rõ nét)">
            <StudyCard size="compact"><StudyCardWord lang="ko">국수</StudyCardWord></StudyCard>
          </Sample>
        </div>
        <Sample label="StudyCard session, từ dài cắt trong thẻ" className="w-full gap-10">
          <StudyCard size="session">
            <StudyCardWord lang="de">Donaudampfschifffahrtsgesellschaft</StudyCardWord>
            <StudyCardReading>{SAMPLE.longLabel}</StudyCardReading>
          </StudyCard>
        </Sample>
        <Sample label="StudyCard game (Đoán, Điền): thấp hơn ở điện thoại" className="w-full gap-10">
          <StudyCard size="game">
            <StudyCardHeader>
              <StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck>
            </StudyCardHeader>
            <StudyCardWord lang="ko">떡볶이</StudyCardWord>
            <StudyCardReading>tteok-bok-ki</StudyCardReading>
          </StudyCard>
        </Sample>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
          <Sample label="DeckCover kind=deck (D1 xấp 3 thẻ xòe quạt, có ảnh)" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover kind="deck" pair="KO → VI" image={noodles} />
            <DeckCoverCaption name="Món ăn Hàn Quốc" summary="12 thẻ, 6 cần ôn" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
          </Sample>
          <Sample label="DeckCover kind=deck (D1 xấp 3 thẻ xòe quạt, CoverIllustration)" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover kind="deck" pair="JA → EN" illustration={{ key: 2, seed: 'dev-ja' }} />
            <DeckCoverCaption name="Japanese N3" summary="3 thẻ, 3 cần ôn" learnedLabel="Đã thuộc 0%" learnedPercent={0} />
          </Sample>
          <Sample label="DeckCover kind=folder (D1 bìa hồ sơ cho bộ mẹ)" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover kind="folder" pair="KO → VI" illustration={{ key: 3, seed: 'dev-folder' }} />
            <DeckCoverCaption name="Tiếng Hàn Tổng hợp" summary="3 bộ con, 360 thẻ" learnedLabel="Đã thuộc 60%" learnedPercent={60} />
          </Sample>
          <Sample label="DeckCover kind=curated (D2 thẻ Index kẻ dòng + tem răng cưa)" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover kind="curated" pair="KO → VI" illustration={{ key: 5, seed: 'dev-curated' }} />
            <DeckCoverCaption name="Du lịch Seoul (Bộ mẫu)" summary="24 thẻ, 10 thẻ mới" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
          </Sample>
          <Sample label="DeckCoverThumb: tiến độ lớp D3 cùng cỡ lg (0 / 12 / 120 thẻ) · cỡ sm/md · folder · curated" className="col-span-2 md:col-span-4">
            <DeckCoverThumb kind="deck" cardCount={0} illustration={{ key: 6, seed: 'deck-0' }} size="lg" />
            <DeckCoverThumb kind="deck" cardCount={12} illustration={{ key: 1, seed: 'deck-12' }} size="lg" />
            <DeckCoverThumb kind="deck" cardCount={120} illustration={{ key: 4, seed: 'deck-120' }} size="lg" />
            <DeckCoverThumb kind="deck" cardCount={12} illustration={{ key: 2, seed: 'deck-sm' }} size="sm" />
            <DeckCoverThumb kind="deck" cardCount={120} illustration={{ key: 7, seed: 'deck-md' }} size="md" />
            <DeckCoverThumb kind="folder" illustration={{ key: 3, seed: 'folder-1' }} size="lg" />
            <DeckCoverThumb kind="curated" illustration={{ key: 5, seed: 'curated-1' }} size="lg" />
          </Sample>
        </div>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-10">
          {EBOOK_SAMPLES.map((item) => (
            <Sample key={item.level} label={item.label} className="*:flex-col *:flex-nowrap *:items-start">
              <StoryBook kind="book" title={item.title} titleLang="ko" level={item.level} seriesLabel={item.series} />
              <StoryBookCaption title={item.caption} progressLabel={item.progress} progressPercent={'percent' in item ? item.percent : undefined} />
            </Sample>
          ))}
        </div>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-10">
          {STORY_SAMPLES.map((item) => (
            <Sample key={item.binding} label={item.label} className="*:flex-col *:flex-nowrap *:items-start">
              <StoryBook binding={item.binding} title={item.title} titleLang="ko" level={item.level} />
              <StoryBookCaption title={item.caption} progressLabel={item.progress} progressPercent={'percent' in item ? item.percent : undefined} />
            </Sample>
          ))}
          <Sample label="StoryBook s (đầu hàng: Ebook & Story)">
            <StoryBook kind="book" title="한국어 첫걸음" titleLang="ko" level="Sơ cấp 1" size="s" />
            <StoryBook binding="tome" title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" />
          </Sample>
        </div>
        <div className="flex flex-wrap items-start gap-x-16 gap-y-14">
          <Sample label="ExamPaper hero, chọn ②, có đoạn đọc và câu sau" className="gap-10">
            <ExamPaper
              format="TOPIK I"
              heading="제102회 읽기"
              question={{ number: '23', text: '다음을 읽고 (  )에 들어갈 말로 가장 알맞은 것을 고르십시오.' }}
              options={OPTIONS}
              selected={1}
              passage="저는 주말마다 공원에 갑니다. 공원에서 친구와 같이 (   ) 운동을 합니다."
              next={{ number: '24', text: '다음 글의 내용과 같은 것을 고르십시오.' }}
              lang="ko"
              label="TOPIK I, câu 23"
            />
          </Sample>
          <Sample label="ExamPaper md, chưa chọn" className="gap-10">
            <ExamPaper
              size="md"
              format="TOPIK II"
              heading="제96회 듣기"
              question={{ number: '1', text: '다음을 듣고 가장 알맞은 그림을 고르십시오.' }}
              options={OPTIONS}
              lang="ko"
              label="TOPIK II, câu 1"
            />
          </Sample>
          <Sample label="ExamPaper md, trang trí (không câu: vạch xám)" className="gap-10">
            <ExamPaper size="md" format="TOPIK II" heading="Nghe · Đọc" lang="vi" label="Tờ đề TOPIK II" />
          </Sample>
          <Sample label="ExamPaper xs (1:1 hàng di động, 4 chấm đáp án)">
            <ExamPaper size="xs" selected={1} lang="ko" label="Tờ đề TOPIK II thu gọn" />
          </Sample>
          <Sample label="ExamPaper stage (khối tối của trang Luyện thi): nằm trọn trong khung, khoảng hở trên và dưới bằng nhau; điện thoại chỉ còn vạch" className="w-full">
            <div className="dark scheme-stage @container flex h-50 w-full max-w-3xl items-center justify-end rounded-4xl bg-stage bg-stage-exam pr-5 md:h-100 md:pr-10">
              <ExamPaper size="stage" format="Cả đề" lang="vi" label="Tờ đề TOPIK I trong khối tối" />
            </div>
          </Sample>
          <Sample label="ObjectCompact (cỡ gọn trên điện thoại, cạnh chữ của dải đầu trang; M24 r2 P6): tờ đề wide, sách upright" className="items-center gap-6">
            <div className="flex h-24 w-30 items-center justify-center">
              <ObjectCompact><ExamPaper size="md" format="Nghe" heading="TOPIK II 제102회 듣기" lang="vi" label="Tờ đề TOPIK II" /></ObjectCompact>
            </div>
            <ObjectCompact fit="upright"><StoryBook binding="paperback" title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" size="l" /></ObjectCompact>
          </Sample>
          <Sample label="MiniSheet, MiniTrophy, MiniKey (ô 44 đầu hàng link: đề thi, lịch sử thi, vào lớp)">
            <span className="flex items-center gap-3"><MiniSheet /><MiniTrophy /><MiniKey /></span>
          </Sample>
        </div>
        <div className="grid gap-x-6 gap-y-10 md:grid-cols-2">
          <Sample label="ClassTicket trên nền trang" className="*:block">
            <Ticket ground="background" />
          </Sample>
          <Sample label="ClassTicket tên dài, trên dải sương" className="*:block">
            <div className="rounded-4xl bg-muted p-5">
              <Ticket ground="muted" long />
            </div>
          </Sample>
        </div>
        <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
          <Sample label="BoxMeter (Mới, hộp 1 đến 7, Đã thuộc màu success)" className="*:flex-col *:flex-nowrap *:items-start">
            {SRS_BOX_POSITIONS.map((position) => {
              const { filledBoxes, totalBoxes, stage } = summarizeSrsBox(position)
              const name = stage === 'new' ? 'Mới' : stage === 'learned' ? 'Đã thuộc' : `Hộp ${position}/${totalBoxes}`
              return (
                <span key={position} className="flex items-center gap-3 type-meta">
                  <BoxMeter filled={filledBoxes} total={totalBoxes} learned={stage === 'learned'} label={name} />
                  <BoxMeter filled={filledBoxes} total={totalBoxes} learned={stage === 'learned'} label={name} size="sm" />
                  <span className="text-muted-foreground">{name}</span>
                </span>
              )
            })}
          </Sample>
          <Sample label="CaptionedBoxMeter (hàng kết quả tìm kiếm)">
            <CaptionedBoxMeter filled={0} total={7} label="Mới" caption="0/7" size="sm" />
            <CaptionedBoxMeter filled={4} total={7} label="Hộp 4/7" caption="4/7" size="sm" />
            <CaptionedBoxMeter filled={7} total={7} learned label="Đã thuộc" caption="Đã thuộc" size="sm" />
          </Sample>
          <Sample label="SrsMaturityBadge (phổ 9 hộp SRS: 0 mới → 1..7 học → 8 thuộc)">
            {([0, 1, 2, 3, 4, 5, 6, 7, 8] as const).map((index) => (
              <SrsMaturityBadge key={index} index={index} label={index === 0 ? 'Mới' : index === 8 ? 'Đã thuộc' : `Hộp ${index}`} intervalLabel={index === 4 ? '7 ngày' : undefined} />
            ))}
          </Sample>
          <Sample label="DaypartIcon (sáng, chiều, tối, khuya; trên dải tối của hero)">
            <span className="dark scheme-stage flex items-center gap-3 rounded-xl bg-stage p-3">
              <DaypartIcon part="morning" />
              <DaypartIcon part="afternoon" />
              <DaypartIcon part="evening" />
              <DaypartIcon part="night" />
            </span>
          </Sample>
          <Sample label="StreakIcon, StreakDay (tuần: T2–T4 đã học)">
            <span className="flex items-center gap-2 type-item">
              <StreakIcon />
              15 ngày liên tiếp
            </span>
            <span className="flex items-center gap-2">
              <StreakDay />
              <StreakDay />
              <StreakDay />
              <span className="size-6 rounded-full border border-border" />
            </span>
          </Sample>
          <Sample label="ProgressRing 24 px (viên S05), size-16 (ô S06): null, 0, 30, 100 %">
            <span className="flex items-center gap-3">
              {[null, 0, 30, 100].map((value) => (
                <ProgressRing key={String(value)} value={value} />
              ))}
            </span>
            <span className="flex items-center gap-3">
              {[null, 30, 100].map((value) => (
                <ProgressRing key={String(value)} value={value} className="size-16" />
              ))}
            </span>
          </Sample>
          <Sample label="Illustration done">
            <Illustration kind="done" />
          </Sample>
        </div>
        <Sample label="Trên nền tối (token của chế độ tối): giấy vật thể vẫn sáng, chip và ô trụ cột chuyển tối" className="w-full">
          <div className="dark flex w-full flex-wrap items-start gap-10 rounded-4xl bg-background p-6 text-foreground">
            <HeroCard />
            <div className="flex w-40 flex-col">
              <DeckCover pair="KO → VI" illustration={{ key: 1, seed: 'dark-deck' }} />
              <DeckCoverCaption name="Món ăn Hàn Quốc" summary="12 thẻ, 6 cần ôn" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
            </div>
            <div className="flex items-center gap-3">
              <MiniSheet />
              <BoxMeter filled={2} total={7} label="Hộp 2/7" />
              <StreakIcon />
              <Illustration kind="done" className="w-28" />
            </div>
            <div className="w-full max-w-110">
              <Ticket ground="background" />
            </div>
          </div>
        </Sample>
      </div>
    </ShowcaseSection>
  )
}
