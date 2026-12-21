import type { EbookBlock } from '../src/core/schema/index.ts'

export const BOOK1_ITEM_HINT_BLOCKS: readonly EbookBlock[] = [
  {
    "blockId": "u07-p165-q2",
    "kind": "exercise-fill",
    "exerciseVersion": 1,
    "payload": {
      "items": [
        {
          "itemId": "u07-p165-q2-i1",
          "ignorePunctuation": true,
          "hint": "크다",
          "promptBefore": "(1) 이 치마는 작아요. ↔",
          "acceptedAnswers": [
            "이 치마는 커요",
            "치마가 커요",
            "이 치마는 큽니다"
          ]
        },
        {
          "itemId": "u07-p165-q2-i2",
          "ignorePunctuation": true,
          "hint": "싸다",
          "promptBefore": "(2) 이 사과는 비싸요. ↔",
          "acceptedAnswers": [
            "이 사과는 싸요",
            "사과가 싸요",
            "이 사과는 쌉니다"
          ]
        },
        {
          "itemId": "u07-p165-q2-i3",
          "ignorePunctuation": true,
          "hint": "나쁘다",
          "promptBefore": "(3) 이 사람은 기분이 좋아요. ↔",
          "acceptedAnswers": [
            "이 사람은 기분이 나빠요",
            "기분이 나빠요",
            "이 사람은 기분이 나쁩니다"
          ]
        },
        {
          "itemId": "u07-p165-q2-i4",
          "ignorePunctuation": true,
          "hint": "예쁘다",
          "promptBefore": "(4) 이 가방은 안 예뻐요. ↔",
          "acceptedAnswers": [
            "이 가방은 예뻐요",
            "가방이 예뻐요",
            "이 가방은 예쁩니다"
          ]
        }
      ]
    }
  },
  {
    "blockId": "u10-p225-q2",
    "kind": "exercise-fill",
    "exerciseVersion": 1,
    "payload": {
      "items": [
        {
          "itemId": "u10-p225-q2-i1",
          "assetId": "e1cba8f6-6333-4311-aacc-878c264e5f12",
          "hint": "50살 / 5월 7일",
          "ignorePunctuation": true,
          "segments": [
            {
              "kind": "text",
              "text": "우리 아버지의 "
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i1-b1",
              "acceptedAnswers": [
                "연세"
              ]
            },
            {
              "kind": "text",
              "text": "는 쉰이십니다. 아버지의 "
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i1-b2",
              "acceptedAnswers": [
                "생신"
              ]
            },
            {
              "kind": "text",
              "text": "은 5월입니다."
            }
          ]
        },
        {
          "itemId": "u10-p225-q2-i2",
          "assetId": "bb4f7ac0-1366-4514-86c1-c4a7052a6bf1",
          "hint": "학교 선생님 → 주부",
          "ignorePunctuation": true,
          "segments": [
            {
              "kind": "text",
              "text": "어머니께서는 작년까지 학교 선생님"
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i2-b1",
              "acceptedAnswers": [
                "이셨습니다",
                "이셨어요"
              ]
            },
            {
              "kind": "text",
              "text": ". 지금은 집에 계십니다. 주부"
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i2-b2",
              "acceptedAnswers": [
                "십니다",
                "이십니다",
                "세요"
              ]
            },
            {
              "kind": "text",
              "text": "."
            }
          ]
        },
        {
          "itemId": "u10-p225-q2-i3",
          "assetId": "c4b45473-71c7-413c-8ac7-27b78a535df9",
          "hint": "중국 음식",
          "ignorePunctuation": true,
          "segments": [
            {
              "kind": "text",
              "text": "한국어 선생님은 중국 음식을 "
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i3-b1",
              "acceptedAnswers": [
                "좋아하십니다",
                "좋아하세요"
              ]
            },
            {
              "kind": "text",
              "text": ". 매일 중국 음식을 "
            },
            {
              "kind": "blank",
              "blankId": "u10-p225-q2-i3-b2",
              "acceptedAnswers": [
                "드십니다",
                "잡수십니다",
                "드세요"
              ]
            },
            {
              "kind": "text",
              "text": "."
            }
          ]
        }
      ]
    }
  }
]
