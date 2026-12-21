import { RefreshCwIcon, Volume2Icon } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarGroup } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { masteryLevel } from '@/shared/lib/mastery-level'
import {
  AuroraArtwork,
  ClassTicket,
  DeckCover,
  DeckCoverCaption,
  DeckCoverThumb,
  ExamPaper,
  CaptionedMasteryMeter,
  Illustration,
  MasteryMeter,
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
import trainTicket from './assets/train-ticket.png'
import umbrella from './assets/umbrella.png'
import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection } from './showcase-section'

const OPTIONS = ['가는데', '가려고', '가거나', '가더니'] as const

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
              <StudyCardHeader>
                <StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck>
              </StudyCardHeader>
              <StudyCardWord lang="ko">국수</StudyCardWord>
              <StudyCardReading>guk-su</StudyCardReading>
              <StudyCardFooter>
                <span className="text-object-muted-foreground">Nhớ nghĩa không?</span>
              </StudyCardFooter>
            </StudyCard>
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
          <Sample label="DeckCover có ảnh, đã thuộc 33 %" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover pair="KO → VI" image={noodles} />
            <DeckCoverCaption name="Món ăn Hàn Quốc" summary="12 thẻ, 6 cần ôn" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
          </Sample>
          <Sample label="DeckCover Obsidian Aurora, 0 %" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover pair="JA → EN" illustration={{ key: 2, seed: 'dev-ja' }} />
            <DeckCoverCaption name="Japanese N3" summary="3 thẻ, 3 cần ôn" learnedLabel="Đã thuộc 0%" learnedPercent={0} />
          </Sample>
          <Sample label="DeckCover tên dài, 100 %" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover pair="KO → VI" illustration={{ key: 3, seed: 'dev-long' }} />
            <DeckCoverCaption name={SAMPLE.unbroken} summary="5 thẻ, đã ôn xong" learnedLabel="Đã thuộc 100%" learnedPercent={100} />
          </Sample>
          <Sample label="DeckCover vocab, progress" className="*:flex-col *:flex-nowrap *:items-stretch">
            <DeckCover pair="KO → VI" illustration={{ key: 5, seed: 'dev-travel' }} />
            <DeckCoverCaption name="Du lịch Seoul" summary="24 thẻ, 10 thẻ mới" learnedLabel="Đã thuộc 33%" learnedPercent={33} />
          </Sample>
          <Sample label="DeckCoverThumb (md 56 px & lg 64 px Bento)">
            <DeckCoverThumb illustration={{ key: 1, seed: 'deck-1' }} />
            <DeckCoverThumb illustration={{ key: 4, seed: 'deck-2' }} size="lg" />
          </Sample>
          <Sample label="AuroraArtwork (6 bảng màu & 6 hình học trừu tượng)" className="col-span-2 md:col-span-3">
            <span className="flex flex-wrap items-center gap-3">
              {[1, 2, 3, 4, 5, 6].map((key) => (
                <AuroraArtwork key={key} illustrationKey={key} seed={`aurora-${key}`} className="size-16 rounded-2xl" />
              ))}
            </span>
          </Sample>
        </div>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-10">
          <Sample label="StoryBook m, đang đọc" className="*:flex-col *:flex-nowrap *:items-start">
            <StoryBook title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" image={trainTicket} />
            <StoryBookCaption title="Tấm vé đi Gangneung" progressLabel="Chương 3 trên 12" progressPercent={25} />
          </Sample>
          <Sample label="StoryBook m, đọc hết" className="*:flex-col *:flex-nowrap *:items-start">
            <StoryBook title="노란 우산" titleLang="ko" level="Sơ cấp 1" image={umbrella} />
            <StoryBookCaption title="Chiếc ô vàng" progressLabel="Đã đọc hết" progressPercent={100} />
          </Sample>
          <Sample label="StoryBook l, chưa đọc, tên dài" className="*:flex-col *:flex-nowrap *:items-start">
            <StoryBook title="할머니의 찻집에서 보낸 마지막 여름 이야기" titleLang="ko" level="Trung cấp 1" size="l" />
            <StoryBookCaption title="Tiệm trà của bà" progressLabel="15 chương, trung cấp 1" />
          </Sample>
          <Sample label="StoryBook s (đầu hàng)">
            <StoryBook title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" image={umbrella} />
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
          <Sample label="ObjectCompact (cỡ gọn trên điện thoại, cạnh chữ của dải đầu trang; M24 r2 P6): tờ đề wide, sách upright" className="items-center gap-6">
            <div className="flex h-24 w-30 items-center justify-center">
              <ObjectCompact>
                <ExamPaper size="md" format="Nghe" heading="TOPIK II 제102회 듣기" lang="vi" label="Tờ đề TOPIK II" />
              </ObjectCompact>
            </div>
            <ObjectCompact fit="upright">
              <StoryBook title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" image={trainTicket} size="l" />
            </ObjectCompact>
          </Sample>
          <Sample label="MiniSheet, MiniTrophy, MiniKey (ô 44 đầu hàng link: đề thi, lịch sử thi, vào lớp)">
            <span className="flex items-center gap-3">
              <MiniSheet />
              <MiniTrophy />
              <MiniKey />
            </span>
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
          <Sample label="MasteryMeter 0 đến 5 nấc (20 % mỗi nấc; 19 % là 0 nấc)" className="*:flex-col *:flex-nowrap *:items-start">
            {[0, 19, 20, 55, 80, 100].map((percent) => {
              const { steps } = masteryLevel(percent)
              return (
                <span key={percent} className="flex items-center gap-3 type-meta">
                  <MasteryMeter steps={steps} label={`${steps} nấc`} />
                  <MasteryMeter steps={steps} label={`${steps} nấc`} size="sm" />
                  <span className="text-muted-foreground">
                    {percent} % → {steps} nấc
                  </span>
                </span>
              )
            })}
          </Sample>
          <Sample label="CaptionedMasteryMeter (hàng thẻ: thanh cỡ sm và chữ n nấc, trong ô 44 và đứng riêng)">
            {[0, 3, 5].map((steps) => (
              <span key={steps} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-muted">
                <CaptionedMasteryMeter steps={steps} label={`Mức thuộc ${steps} nấc`} caption={`${steps} nấc`} size="sm" />
              </span>
            ))}
            <CaptionedMasteryMeter steps={2} label="Mức thuộc 2 nấc" caption="2 nấc" size="sm" />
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
              <MasteryMeter steps={2} label="2 nấc" />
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
