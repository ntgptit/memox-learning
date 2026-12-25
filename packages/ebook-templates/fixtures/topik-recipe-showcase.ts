import type { EbookChapterDocument } from '../src/core/schema/index.ts'

export const TOPIK_RECIPE_SHOWCASE_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'topik/topik-2-recipe',
  chapterAccent: 'primary',
  runningFooter: {
    left: '3급 목표',
    right: 'Chapter 7 · 그래프',
  },
  pages: [
    {
      pageId: 'sc-p1',
      pageOrder: 1,
      pageLabel: '126',
      side: 'left',
      pageKind: 'chapter-opener',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-open-head',
          payload: { level: 1, badge: '7', title: '그래프' },
        },
        {
          kind: 'section-heading',
          blockId: 'sc-sec-1',
          payload: {
            level: 2,
            badge: '1',
            title: '그래프의 내용과 일치하는 것',
            subtitle: '**읽기 [10]번 유형**은 그래프의 제목과 항목을 빠르게 비교하여 글의 내용과 같은 선택지를 고르는 문항이다.',
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-vocab-hint',
          payload: {
            tone: 'warning',
            body: '어휘와 표현(p.17)을 미리 공부하자!',
          },
        },
        {
          kind: 'section-heading',
          blockId: 'sc-recipe-label',
          payload: { level: 2, title: '읽기 10번 | 황금 레시피' },
        },
        {
          kind: 'page-note',
          blockId: 'sc-recipe-steps',
          payload: {
            tone: 'tip',
            title: '황금 레시피',
            body: '① 그래프는 먼저 보지 않는다.\n② 선택지부터 읽고 그래프와 비교한다.\n③ 비교 표현의 방향과 수치를 확인한다.',
          },
        },
        {
          kind: 'example-box',
          blockId: 'sc-recipe-example',
          payload: {
            label: '〈그래프〉',
            lines: [
              { lineId: 'sc-ex-1', role: 'callout', text: '★ 읽지 말고 확인합시다.' },
              { lineId: 'sc-ex-2', role: 'caption', text: '①\u00A0비교  ②\u00A0비교  ③\u00A0비교  ④\u00A0비교' },
            ],
          },
        },
        {
          kind: 'cue-table',
          blockId: 'sc-ranking',
          payload: {
            caption: 'Ranking 10',
            headerHidden: true,
            headers: ['순위', '핵심 표현', '예문'],
            rows: [
              { lineId: 'sc-rk-1', cells: ['01', '가장 많다 / 적다', '혼자 운동하는 사람이 가장 많다.'] },
              { lineId: 'sc-rk-2', cells: ['02', '절반을 넘다', '찬성 비율이 전체의 절반을 넘는다.'] },
              { lineId: 'sc-rk-3', cells: ['03', '보다 높다 / 낮다', '주말 이용률이 평일보다 높다.'] },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sc-p2',
      pageOrder: 2,
      pageLabel: '127',
      side: 'right',
      pageKind: 'practice',
      studyGuideMode: 'worked-example',
      evidenceLinks: [
        {
          linkId: 'sc-lnk-1',
          fromAnchor: 'option:sc-q1:sc-q1-o1',
          toAnchors: ['chart:sc-c1:c-stab'],
          side: 'left',
          verdict: 'incorrect',
          label: '(X)',
          targetSummary: '주말 휴식 16%',
        },
        {
          linkId: 'sc-lnk-2',
          fromAnchor: 'option:sc-q1:sc-q1-o2',
          toAnchors: ['chart:sc-c1:c-cost', 'chart:sc-c1:c-fit'],
          side: 'left',
          verdict: 'incorrect',
          label: '(X)',
          targetSummary: '비용 12% · 흥미 13%',
        },
        {
          linkId: 'sc-lnk-3',
          fromAnchor: 'option:sc-q1:sc-q1-o3',
          toAnchors: ['chart:sc-c1:c-grow'],
          side: 'left',
          verdict: 'correct',
          label: '(O)',
          targetSummary: '자기 계발 7%',
        },
        {
          linkId: 'sc-lnk-4',
          fromAnchor: 'option-end:sc-q1:sc-q1-o4',
          toAnchors: ['chart:sc-c1:c-time'],
          side: 'right',
          verdict: 'incorrect',
          label: '(X)',
          targetSummary: '시간 여유 48%',
        },
      ],
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-gichul-head',
          payload: { level: 2, title: '읽기 10번 | 기출문제', subtitle: '비교' },
        },
        {
          kind: 'chart',
          blockId: 'sc-c1',
          fallbackText: '여가 활동 선택 기준 원그래프',
          payload: {
            chartType: 'pie',
            title: '여가 활동 선택의 기준',
            unit: '%',
            categories: [
              { categoryId: 'c-etc', label: '기타' },
              { categoryId: 'c-time', label: '시간 여유' },
              { categoryId: 'c-stab', label: '주말 휴식' },
              { categoryId: 'c-fit', label: '개인 흥미' },
              { categoryId: 'c-cost', label: '비용 부담' },
              { categoryId: 'c-grow', label: '자기 계발' },
            ],
            series: [{ seriesId: 's-pie', label: '비율', values: [4, 48, 16, 13, 12, 7] }],
          },
        },
        {
          kind: 'exercise-choice',
          blockId: 'sc-ex-1',
          exerciseVersion: 1,
          payload: {
            prompt: '[1~2] 다음 글 또는 도표의 내용과 같은 것을 고르십시오.',
            items: [
              {
                itemId: 'sc-q1',
                sourceLabel: '1',
                sourceCitation: 'TOPIK Ⅱ 〈모의 예시 읽기 10번〉',
                materialBlockIds: ['sc-c1'],
                options: [
                  { optionId: 'sc-q1-o1', label: '① 주말 휴식을 중요하게 생각하는 사람이 가장 적다.' },
                  { optionId: 'sc-q1-o2', label: '② 비용 부담과 개인 흥미의 비율이 서로 같다.' },
                  { optionId: 'sc-q1-o3', label: '③ 자기 계발보다 비용 부담을 중요하게 생각하는 사람이 더 많다.' },
                  { optionId: 'sc-q1-o4', label: '④ 시간 여유를 중요하게 생각하는 사람이 전체의 반을 넘는다.' },
                ],
                correctOptionIds: ['sc-q1-o3'],
              },
            ],
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-note-1',
          region: 'right-col',
          payload: {
            tone: 'info',
            title: '해설',
            body: '정답은 ③번\n자기 계발(7%) VS 비용 부담(12%)\n선택지와 그래프의 정보가 일치한다.',
          },
        },
        {
          kind: 'chart',
          blockId: 'sc-c2',
          fallbackText: '세대별 독서 방식 비교 막대그래프',
          payload: {
            chartType: 'bar',
            title: '세대별 독서 매체 이용 현황',
            unit: '%',
            axis: { min: 0, max: 80, step: 20 },
            categories: [
              { categoryId: 'g-20', label: '20대' },
              { categoryId: 'g-40', label: '40대' },
              { categoryId: 'g-60', label: '60대' },
            ],
            series: [
              { seriesId: 's-ebook', label: '전자책', values: [48, 60, 68] },
              { seriesId: 's-paper', label: '종이책', values: [18, 41, 27] },
            ],
          },
        },
        {
          kind: 'exercise-choice',
          blockId: 'sc-ex-2',
          exerciseVersion: 1,
          payload: {
            items: [
              {
                itemId: 'sc-q2',
                sourceLabel: '2',
                sourceCitation: 'TOPIK Ⅱ 〈모의 예시 읽기 10번〉',
                materialBlockIds: ['sc-c2'],
                options: [
                  { optionId: 'sc-q2-o1', label: '① 종이책을 보는 비율은 20대와 60대가 같다.' },
                  { optionId: 'sc-q2-o2', label: '② 모든 세대가 전자책보다 종이책을 더 많이 본다.' },
                  { optionId: 'sc-q2-o3', label: '③ 종이책을 보는 비율은 60대가 40대보다 낮다.' },
                  { optionId: 'sc-q2-o4', label: '④ 전자책을 보는 비율은 20대가 40대보다 높다.' },
                ],
                correctOptionIds: ['sc-q2-o3'],
              },
            ],
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-note-2',
          region: 'right-col',
          payload: {
            tone: 'info',
            title: '해설',
            body: '정답은 ③번\n종이책은 밝은색 막대인데 60대가 40대보다 낮은 것을 확인할 수 있다.\n① 20대 < 60대\n② 전자책 > 종이책\n❸ 60대 < 40대 정답\n④ 20대 < 40대',
          },
        },
      ],
    },
    {
      pageId: 'sc-p3',
      pageOrder: 3,
      pageLabel: '93',
      side: 'right',
      pageKind: 'practice',
      studyGuideMode: 'worked-example',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-read-head',
          payload: { level: 2, title: '읽기 19~20번 | 기출문제', subtitle: '접속사 · 내용 일치' },
        },
        {
          kind: 'reading-passage',
          blockId: 'sc-rp-1',
          payload: {
            paragraphs: [
              {
                lineId: 'sc-rp-l1',
                text: '온라인 계정을 만들 때 설정하는 @A비밀번호는 초기에는 숫자 네 개면 충분했다. 하지만 최근에는 @B==b:보안 강화를 위해 특수 문자까지 넣어 만들어야 한다.== ({{blank}}) ==비밀번호 변경도 주기적으로 해야 한다. 이 때문에 이용자는 번거로움을 느끼는 것은 물론이고 자주 바뀌는 암호를 기억하기 어렵다.== @C==c:개인 정보 보호를 이용자에게만 요구하지 말고 기업도 보안 기술 개발에 적극 투자해야 한다.==',
              },
            ],
          },
        },
        {
          kind: 'exercise-choice',
          blockId: 'sc-ex-19',
          exerciseVersion: 1,
          payload: {
            items: [
              {
                itemId: 'sc-q19',
                sourceLabel: '19',
                prompt: '({{blank}})에 들어갈 알맞은 것을 고르십시오.',
                choiceLayout: 'row',
                options: [
                  { optionId: 'sc-q19-o1', label: '① 그러면' },
                  { optionId: 'sc-q19-o2', label: '② 게다가' },
                  { optionId: 'sc-q19-o3', label: '③ 반면에' },
                  { optionId: 'sc-q19-o4', label: '④ 이처럼' },
                ],
                correctOptionIds: ['sc-q19-o2'],
              },
            ],
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-note-19',
          region: 'right-col',
          payload: {
            tone: 'info',
            continuation: true,
            body: '정답은 ②번\n빈칸 뒤에 ‘비밀번호 변경도’라고 하여 추가의 의미를 나타내므로 ‘게다가’가 정답이다.',
          },
        },
        {
          kind: 'exercise-choice',
          blockId: 'sc-ex-20',
          exerciseVersion: 1,
          payload: {
            items: [
              {
                itemId: 'sc-q20',
                sourceLabel: '20',
                prompt: '위 글의 내용과 같은 것을 고르십시오.',
                sourceCitation: 'TOPIK Ⅱ 〈모의 예시 읽기 19~20번〉',
                options: [
                  { optionId: 'sc-q20-o1', label: '① 이용자는 비밀번호 변경 때문에 번거로움을 느낀다.' },
                  { optionId: 'sc-q20-o2', label: '② 초기의 비밀번호는 숫자 네 개로는 만들 수 없었다.' },
                  { optionId: 'sc-q20-o3', label: '③ 이용자는 기업에 비밀번호 설정을 까다롭게 요구한다.' },
                  { optionId: 'sc-q20-o4', label: '④ 비밀번호 설정 시에 숫자와 문자 중 하나만 선택해야 한다.' },
                ],
                correctOptionIds: ['sc-q20-o1'],
              },
            ],
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-note-20',
          region: 'right-col',
          payload: {
            tone: 'info',
            continuation: true,
            body: '정답은 ①번\n❶ 정답\n② 초기 비밀번호는 숫자 네 개로 ==a:(만들 수 있었다.) not A==\n③ ==c:(기업은 이용자에게)== 설정을 요구한다. ==c:not C==\n④ ==b:(숫자와 문자까지 모두 선택해야 한다.) not B==',
          },
        },
      ],
    },
    {
      pageId: 'sc-p4',
      pageOrder: 4,
      pageLabel: '128',
      side: 'left',
      pageKind: 'practice',
      studyGuideMode: 'after-check',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-yesang-tab',
          payload: { level: 2, title: '예상문제' },
        },
        {
          kind: 'section-heading',
          blockId: 'sc-yesang-label',
          payload: { level: 2, title: '읽기 10번 | 예상문제', subtitle: '비교' },
        },
        {
          kind: 'chart',
          blockId: 'sc-c3',
          fallbackText: '어린이 희망 직업 조사 그래프',
          payload: {
            chartType: 'bar',
            title: '초등학생이 선호하는 방과 후 활동',
            unit: '%',
            captionBadge: '4~14세 어린이 1004명 대상',
            axis: { min: 0, max: 60, step: 20 },
            categories: [
              { categoryId: 'act-sport', label: '운동' },
              { categoryId: 'act-art', label: '미술' },
              { categoryId: 'act-code', label: '코딩' },
              { categoryId: 'act-music', label: '음악' },
            ],
            series: [{ seriesId: 's-act', label: '응답률', values: [42, 28, 19, 11] }],
          },
        },
        {
          kind: 'exercise-choice',
          blockId: 'sc-ex-yesang',
          exerciseVersion: 1,
          payload: {
            prompt: '다음을 듣고 그래프의 내용과 같은 것을 고르십시오. (2점)',
            audioCue: { cueId: 'sc-cue-18', label: 'CD1 TRACK 18', trackKey: 'cd1-track-18' },
            items: [
              {
                itemId: 'sc-yq1',
                sourceLabel: '1',
                materialBlockIds: ['sc-c3'],
                options: [
                  { optionId: 'sc-yq1-o1', label: '① 운동을 가장 선호하는 어린이가 제일 많다.' },
                  { optionId: 'sc-yq1-o2', label: '② 음악보다 코딩을 덜 선호한다.' },
                  { optionId: 'sc-yq1-o3', label: '③ 미술의 응답률이 절반을 넘는다.' },
                  { optionId: 'sc-yq1-o4', label: '④ 운동과 미술의 비율이 같다.' },
                ],
                correctOptionIds: ['sc-yq1-o1'],
              },
            ],
          },
        },
        {
          kind: 'page-note',
          blockId: 'sc-note-yesang',
          region: 'right-col',
          payload: {
            tone: 'info',
            title: '해설',
            body: '정답은 ①번\n❶ 운동이 42%로 가장 높다. 정답',
          },
        },
      ],
    },
    {
      pageId: 'sc-p5',
      pageOrder: 5,
      pageLabel: '134',
      side: 'left',
      pageKind: 'practice',
      studyGuideMode: 'worked-example',
      evidenceLinks: [
        {
          linkId: 'sc-w-lnk-1',
          fromAnchor: 'inline:sc-w-org',
          toAnchors: ['inline:sc-info-org'],
          side: 'top',
          tone: 'writing',
          targetSummary: '조사 기관: 한국독서연구소',
        },
        {
          linkId: 'sc-w-lnk-2',
          fromAnchor: 'inline:sc-w-target',
          toAnchors: ['inline:sc-info-target'],
          side: 'top',
          tone: 'writing',
          targetSummary: '조사 대상: 20대 이상 성인 남녀 3,000명',
        },
      ],
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-write-head',
          payload: { level: 2, title: '쓰기 53번 | 기출문제', subtitle: '찬반 · 원인' },
        },
        {
          kind: 'cue-table',
          blockId: 'sc-write-info',
          payload: {
            caption: '주말 독서 모임 참여 의향 조사',
            headers: ['항목', '조사 내용'],
            rows: [
              { lineId: 'sc-info-l1', cells: ['조사 기관', '[[sc-info-org|한국독서연구소]]'] },
              { lineId: 'sc-info-l2', cells: ['조사 대상', '[[sc-info-target|20대 이상 성인 남녀 3,000명]]'] },
              { lineId: 'sc-info-l3', cells: ['조사 결과', '찬성 80% (지식 확장 67%, 교류 33%) / 반대 20%'] },
            ],
          },
        },
        {
          kind: 'exercise-write',
          blockId: 'sc-ex-write',
          exerciseVersion: 1,
          payload: {
            surface: 'notebook',
            items: [
              {
                itemId: 'sc-wq1',
                sourceLabel: '53',
                prompt: '다음을 참고하여 조사 결과에 대한 글을 200~300자로 쓰시오. (30점)',
                materialBlockIds: ['sc-write-info'],
                minChars: 200,
                maxChars: 300,
                sourceCitation: 'TOPIK Ⅱ 〈모의 예시 쓰기 53번〉',
                sampleAnswer: '[[sc-w-org|(한국독서연구소)]]에서 [[sc-w-target|(20대 이상 성인 남녀 3,000명)]]을 대상으로 조사한 결과 80%가 찬성하였다. 이유로는 지식 확장 67%, 교류 33% 순으로 나타났다.',
                displayModelInGrid: true,
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sc-p6',
      pageOrder: 6,
      pageLabel: '139',
      side: 'right',
      pageKind: 'exam-cover',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-cover-head',
          payload: {
            level: 1,
            title: '실전모의고사',
            subtitle: 'TOPIK Ⅱ (3급) · 듣기, 쓰기, 읽기',
          },
        },
      ],
    },
    {
      pageId: 'sc-p7',
      pageOrder: 7,
      pageLabel: '13',
      side: 'right',
      pageKind: 'level-opener',
      blocks: [
        {
          kind: 'custom',
          blockId: 'sc-level-3',
          payload: {
            customTypeId: 'topik/topik-2-recipe:level-opener',
            payloadVersion: 1,
            fallbackText: '3급 배점 130점',
            data: {
              levelNumber: '3',
              levelUnit: '급',
              scoreLabel: '배점',
              scoreValue: '130점',
              groups: [
                {
                  groupId: 'sc-lg-1',
                  rows: [
                    {
                      nodes: [
                        { label: '읽기 [1~2]번', sublabel: '<알맞은 문법>' },
                        { label: '읽기 [3~4]번', sublabel: '<유사 문법>' },
                      ],
                    },
                    {
                      nodes: [{ label: '읽기 [5~8]번', sublabel: '<광고>' }],
                    },
                    {
                      nodes: [
                        { label: '듣기 [1~2]번', sublabel: '<알맞은 그림>' },
                        { label: '듣기 [4~8]번', sublabel: '<이어질 수 있는 말>' },
                        { label: '듣기 [9~12]번', sublabel: '<이어서 할 행동>' },
                      ],
                    },
                  ],
                },
                {
                  groupId: 'sc-lg-2',
                  rows: [
                    {
                      nodes: [
                        { label: '읽기 [10]번', sublabel: '<그래프 확인하기>' },
                        { label: '듣기 [3]번', sublabel: '<그래프 이해하기>' },
                        { label: '쓰기 [53]번', sublabel: '<그래프 설명하기>' },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
    },
    {
      pageId: 'sc-p8',
      pageOrder: 8,
      pageLabel: '155',
      side: 'right',
      pageKind: 'content',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-p8-head',
          payload: {
            level: 2,
            title: '듣기 21번~22번 | Ranking',
          },
        },
        {
          kind: 'cue-table',
          blockId: 'sc-rank-2col',
          payload: {
            caption: 'Ranking 10',
            badge: '꼭 외워야 할 표현 1/9',
            layout: 'two-col',
            headers: ['번호', '표현'],
            headerHidden: true,
            footnote: '※ 중심 생각 유형에서 가장 자주 나오는 핵심 표현',
            rows: [
              { lineId: 'sc-r2-1', cells: ['01', '-는 게 좋다.\n-는 게 낫다.\n-는 게 괜찮다.'] },
              { lineId: 'sc-r2-2', cells: ['02', '-아/어야 ~\n-아/어야 하다.'] },
              { lineId: 'sc-r2-3', cells: ['03', '그래서 ____'] },
              { lineId: 'sc-r2-4', cells: ['04', '가장 중요한 건 ____\n-는 게 중요하다.\n-(으)ㄹ 필요가 있다.'] },
              { lineId: 'sc-r2-5', cells: ['05', '-아/어 보세요.\n-는 게 어때요?'] },
              { lineId: 'sc-r2-6', cells: ['06', '-고 싶다.\n-(으)면 좋겠다.'] },
            ],
          },
        },
        {
          kind: 'cue-table',
          blockId: 'sc-vocab-3col',
          payload: {
            layout: 'vocab-columns',
            headers: ['찬성 표현', '반대 표현', '기타 표현'],
            rows: [
              { lineId: 'sc-vc-1', cells: ['찬성하다 = 동의하다', '반대하다 = 반박하다', '주장하다'] },
              { lineId: 'sc-vc-2', cells: ['공감하다', '비판하다 = 지적하다', '제시하다 = 제안하다'] },
              { lineId: 'sc-vc-3', cells: ['지지하다', '염려하다', '분석하다'] },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sc-p9',
      pageOrder: 9,
      pageLabel: '120',
      side: 'left',
      pageKind: 'exercise',
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-p9-pill',
          payload: {
            level: 3,
            badge: '3급 실전모의고사',
            title: 'TOPIK Ⅱ 쓰기',
            subtitle: '(51번 ~ 52번)',
          },
        },
        {
          kind: 'artifact-card',
          blockId: 'sc-p9-browser',
          payload: {
            variant: 'browser-window',
            title: '함께 공부할 분 구함.',
            lines: [
              {
                lineId: 'sc-br-1',
                text: '도서관에서 매주 토요일에 한국어를 공부하고 있습니다. 함께 ({{blank:ㄱ}}). 관심 있는 분은 ({{blank:ㄴ}}).',
              },
            ],
          },
        },
        {
          kind: 'artifact-card',
          blockId: 'sc-p9-chalk',
          payload: {
            variant: 'chalkboard-poster',
            title: '동아리 회원 모집',
            lines: [
              {
                lineId: 'sc-ch-1',
                text: '우리 독서 모임에서 매달 책을 함께 읽고 이야기할 분을 ({{blank:ㄱ}}). 참여를 원하시면 학생회관으로 ({{blank:ㄴ}}).',
              },
            ],
          },
        },
        {
          kind: 'example-box',
          blockId: 'sc-p9-bogi',
          payload: {
            variant: 'bogi',
            label: '보기',
            lines: [
              {
                lineId: 'sc-bg-1',
                text: '상업적 공간으로 채워진 거리를 보며 눈살을 찌푸리는 이들도 많다.',
              },
            ],
          },
        },
        {
          kind: 'example-box',
          blockId: 'sc-p9-order',
          payload: {
            variant: 'ordering',
            lines: [
              { lineId: 'sc-or-1', speaker: '(가)', text: '환경을 위해 포장 없이 물건을 파는 가게가 늘고 있다.' },
              { lineId: 'sc-or-2', speaker: '(나)', text: '손님들은 직접 빈 용기를 가져와 필요한 만큼 담아 간다.' },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sc-p10',
      pageOrder: 10,
      pageLabel: '134',
      side: 'left',
      pageKind: 'exercise',
      studyGuideMode: 'worked-example',
      evidenceLinks: [
        {
          linkId: 'sc-q53-lnk-1',
          fromAnchor: 'inline:sc-q53-w-org',
          toAnchors: ['inline:sc-q53-org'],
          side: 'top',
          tone: 'writing',
          targetSummary: '조사 기관: 한국생활연구소',
        },
        {
          linkId: 'sc-q53-lnk-2',
          fromAnchor: 'inline:sc-q53-w-r1',
          toAnchors: ['inline:sc-q53-r1'],
          side: 'top',
          tone: 'writing',
          targetSummary: '1위: 시간 절약',
        },
      ],
      blocks: [
        {
          kind: 'section-heading',
          blockId: 'sc-p10-head',
          payload: {
            level: 2,
            title: '쓰기 53번 | 기출문제',
            subtitle: '순위, 변화, 기타',
          },
        },
        {
          kind: 'custom',
          blockId: 'sc-q53-infographic',
          payload: {
            customTypeId: 'topik/topik-2-recipe:q53-infographic',
            payloadVersion: 1,
            fallbackText: '한국생활연구소 조사 결과',
            data: {
              layout: 'rounded',
              meta: [
                { label: '조사 기관', value: '[[sc-q53-org|한국생활연구소]]' },
                { label: '조사 대상', value: '성인 남녀 2,000명' },
              ],
              panels: [
                {
                  kind: 'chart',
                  title: '전자책을 자주 읽는가',
                  chart: {
                    chartType: 'bar-horizontal',
                    title: '전자책을 자주 읽는가',
                    unit: '%',
                    series: [
                      { seriesId: 's-m', label: '남', values: [78, 22] },
                      { seriesId: 's-f', label: '여', values: [64, 36] },
                    ],
                    categories: [
                      { categoryId: 'c-yes', label: '그렇다' },
                      { categoryId: 'c-no', label: '아니다' },
                    ],
                  },
                },
                {
                  kind: 'ranked-table',
                  title: '이용하는 이유',
                  columns: ['남', '여'],
                  rows: [
                    { rank: '1위', cells: ['[[sc-q53-r1|시간 절약]]', '휴대 편리'] },
                    { rank: '2위', cells: ['비용 절감', '검색 편리'] },
                  ],
                },
              ],
            },
          },
        },
        {
          kind: 'exercise-write',
          blockId: 'sc-p10-write',
          exerciseVersion: 1,
          payload: {
            surface: 'notebook',
            items: [
              {
                itemId: 'sc-p10-wq1',
                sourceLabel: '53',
                prompt: '다음을 참고하여 조사 결과에 대한 글을 200~300자로 쓰시오. (30점)',
                displayModelInGrid: true,
                sampleAnswer: '([[sc-q53-w-org|한국생활연구소]])에서 성인 남녀 2,000명을 대상으로 조사한 결과 남자는 [[sc-q53-w-r1|시간 절약]]이 1위로 나타났다.',
                sourceCitation: 'TOPIK Ⅱ 〈예시 쓰기 53번〉',
              },
            ],
          },
        },
      ],
    },
    {
      pageId: 'sc-p11',
      pageOrder: 11,
      pageLabel: '275',
      side: 'right',
      pageKind: 'content',
      blocks: [
        {
          kind: 'custom',
          blockId: 'sc-p11-chat',
          payload: {
            customTypeId: 'topik/topik-2-recipe:recipe-pattern',
            payloadVersion: 1,
            fallbackText: '유형 1 남자의 요구',
            data: {
              variant: 'chat-pattern',
              title: '유형 1 <남자의 요구>',
              summaryPair: {
                leftSpeaker: '남자',
                leftText: '연락하세요.',
                rightSpeaker: '여자',
                rightText: '네. 알겠습니다.',
              },
              turns: [
                { speaker: 'male' },
                { speaker: 'female' },
                {
                  speaker: 'male',
                  expressions: ['연락하세요.', '연락해 보세요.', '연락해 보시겠어요?', '연락해 주세요.', '연락해 주시겠어요?', '연락해 줄 수 있어요?'],
                },
                { speaker: 'female', expressions: ['네.'] },
              ],
              tip: '여자가 마지막 대화에서 수락하므로 남자의 세 번째 발화에서 요구하는 행동을 정확히 들어야 한다.',
            },
          },
        },
        {
          kind: 'custom',
          blockId: 'sc-p11-formula',
          payload: {
            customTypeId: 'topik/topik-2-recipe:recipe-pattern',
            payloadVersion: 1,
            fallbackText: '대응 유형 공식',
            data: {
              variant: 'formula',
              lead: '대응: 두 내용이 어떤 관계에 의하여 서로 짝이 되는 유형',
              formula: "A : B = A' : (B')",
              choices: ["① B'", '② C', '③ D', '④ E'],
              steps: ['빈칸 앞과 뒤의 내용 중에서 유의어를 찾는다.', '접속사의 종류를 확인한 후 선택지에서 고른다.'],
            },
          },
        },
        {
          kind: 'example-box',
          blockId: 'sc-p11-spiral',
          payload: {
            variant: 'spiral-outline',
            label: '개요',
            lines: [
              { lineId: 'sc-sp-1', speaker: '1. 서론', text: '(1) 독서 습관의 의미와 현황' },
              { lineId: 'sc-sp-2', speaker: '2. 본론', text: '(1) 장점: 사고력 확장, 어휘력 향상\n(2) 문제점: 시간 부족, 집중 저하' },
              { lineId: 'sc-sp-3', speaker: '3. 결론', text: '하루 15분씩 꾸준히 읽는 태도가 중요하다.' },
            ],
          },
        },
        {
          kind: 'exercise-write',
          blockId: 'sc-p11-q54',
          exerciseVersion: 1,
          payload: {
            surface: 'notebook',
            items: [
              {
                itemId: 'sc-p11-q54-item',
                sourceLabel: '54',
                prompt: '다음을 주제로 하여 자신의 생각을 600~700자로 쓰시오. (50점)',
                minChars: 600,
                maxChars: 700,
                exampleGridLabel: '* 원고지 쓰기의 예',
                exampleGridText: '우리 몸에서 주름이 가장 많은 곳은 바로 입술이다. 입술에 주름이 많은',
              },
            ],
          },
        },
      ],
    },
  ],
}

export const TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'block:sc-open-head': 'Chương 7 · Biểu đồ',
  'block:sc-sec-1': 'Chọn nội dung trùng khớp với biểu đồ',
  'note:sc-vocab-hint': 'Học trước từ vựng và biểu hiện ở trang 17!',
  'note:sc-recipe-steps': '① Không đọc biểu đồ trước.\n② Đọc phương án trước rồi đối chiếu biểu đồ.\n③ Kiểm tra chiều so sánh và con số.',
  'line:sc-ex-1': '★ Đừng đọc hết, hãy kiểm tra đối chiếu.',
  'line:sc-ex-2': '① So sánh  ② So sánh  ③ So sánh  ④ So sánh',
  'line:sc-rk-1': 'Nhiều nhất / ít nhất',
  'line:sc-rk-2': 'Vượt quá một nửa',
  'line:sc-rk-3': 'Cao hơn / thấp hơn',
  'line:sc-rp-l1': 'Mật khẩu tài khoản trực tuyến ban đầu chỉ cần bốn chữ số, nhưng gần đây phải thêm ký tự đặc biệt và đổi định kỳ.',
  'line:sc-info-l1': 'Cơ quan khảo sát: Viện Nghiên cứu Đọc sách Hàn Quốc',
  'line:sc-info-l2': 'Đối tượng khảo sát: 3.000 nam nữ trưởng thành từ độ tuổi 20',
  'line:sc-info-l3': 'Ủng hộ 80% (mở rộng kiến thức 67%, giao lưu 33%) / Phản đối 20%',
  'chartCaptionBadge:sc-c3': 'Khảo sát 1.004 trẻ em 4~14 tuổi',
  'line:sc-r2-1': 'Nên / tốt hơn / ổn khi làm gì',
  'line:sc-r2-2': 'Phải làm gì',
  'line:sc-r2-3': 'Vì vậy ____',
  'line:sc-r2-4': 'Điều quan trọng nhất là / cần thiết phải',
  'line:sc-r2-5': 'Hãy thử / làm thế nào',
  'line:sc-r2-6': 'Muốn / ước gì',
  'line:sc-vc-1': 'Tán thành = đồng ý / Phản đối = bác bỏ / Chủ trương',
  'line:sc-vc-2': 'Đồng cảm / Phê phán = chỉ trích / Đề xuất',
  'line:sc-vc-3': 'Ủng hộ / Lo ngại / Phân tích',
  'line:sc-br-1': 'Tôi đang học tiếng Hàn mỗi thứ Bảy tại thư viện.',
  'prompt:sc-ex-1': '[1~2] Chọn câu đúng với nội dung bài viết hoặc biểu đồ sau.',
  'prompt:sc-ex-yesang': 'Nghe rồi chọn câu đúng với nội dung biểu đồ. (2 điểm)',
  'itemPrompt:sc-ex-19:sc-q19': 'Chọn từ thích hợp để điền vào ({{blank}}).',
  'itemPrompt:sc-ex-20:sc-q20': 'Chọn câu đúng với nội dung bài viết trên.',
  'itemPrompt:sc-ex-write:sc-wq1': 'Tham khảo nội dung sau, viết một bài 200~300 chữ về kết quả khảo sát. (30 điểm)',
  'itemPrompt:sc-p10-write:sc-p10-wq1': 'Tham khảo nội dung sau, viết một bài 200~300 chữ về kết quả khảo sát. (30 điểm)',
  'itemPrompt:sc-p11-q54:sc-p11-q54-item': 'Viết suy nghĩ của bạn về chủ đề sau trong 600~700 chữ. (50 điểm)',
  'line:sc-ch-1': 'Câu lạc bộ đọc sách tuyển thành viên đọc và trao đổi hàng tháng.',
  'line:sc-bg-1': 'Nhiều người cau mày khi nhìn con phố tràn ngập không gian thương mại.',
  'line:sc-or-1': 'Các cửa hàng bán hàng không bao bì vì môi trường đang tăng.',
  'line:sc-or-2': 'Khách hàng tự mang hộp rỗng đến lấy lượng cần thiết.',
  'line:sc-sp-1': '(1) Ý nghĩa và thực trạng của thói quen đọc sách',
  'line:sc-sp-2': '(1) Ưu điểm: mở rộng tư duy, tăng vốn từ\n(2) Vấn đề: thiếu thời gian, giảm tập trung',
  'line:sc-sp-3': 'Thái độ đọc đều đặn 15 phút mỗi ngày rất quan trọng.',
}
