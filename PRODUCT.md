# Product

<!-- impeccable:product-schema 1 -->

> 인터뷰 없이 사용자 요청문에서 추론해 작성함(사용자가 "일단 해봐"로 진행 지시). [추론] 표시는 확인 전 항목.

## Platform

web

## Stack

Next.js (App Router) + Tailwind CSS — 사용자 지정. 목업이므로 백엔드 없이 목데이터.

## Users

- 선생님: 자기 수업 시간표 확인·편집, 반별 학생·출결 관리. [추론] 수업 사이 쉬는 시간에 교무실 PC나 휴대폰으로 확인.
- 학생: 오늘/이번 주 수업, 강의실, 과제 확인. 주로 휴대폰.
- 학부모: 자녀의 수업 일정·출결·공지 확인. 주로 휴대폰.
- 원장: 학원 전체 KPI, 강의실 점유, 반 편성(정원·배정) 관리. 주로 데스크톱.

## Product Purpose

학원의 수업·강의실·반 편성 일정을 역할별로 한 곳에서 보고 관리한다. 목업 단계의 목표는 각 역할의 핵심 화면 흐름을 설득력 있게 보여주는 것.

## Capabilities and Constraints

- 화면: 랜딩, 로그인/역할 선택, 선생님(홈·일정편집·반 상세), 학생 홈, 학부모 홈, 원장(KPI·강의실 점유·반 편성).
- 다크/라이트 모드, 모바일 대응 필수.
- 데이터는 전부 목데이터. 실제 인증 없음.

## Brand Commitments

- 보라색 십자 로고(첨부 이미지를 SVG로 벡터화)와 키 컬러 진보라 #613F80 필수.
- 디자인 1순위: Figma subBase 커뮤니티 파일의 변수·컴포넌트(SUIT 폰트, surface/text/border 의미 토큰, Button·Tab·Chip·Section Message·Bottom Navigation 등).
- 디자인 2순위: Supabase 공개 소스(apps/www, apps/studio, packages/ui)의 레이아웃·컴포넌트 패턴. Supabase 로고·카피 사용 금지.
- 제품명: [추론] "학원플랜" (사용자 미지정, 임시명).

## Evidence on Hand

- 로고: 사용자 첨부 PNG (보라 십자). 실제 고객·후기·수치 없음 — 랜딩에 지어낸 고객사·후기·통계 금지.

## Product Principles

1. 역할마다 첫 화면은 "지금/다음 수업"이 먼저다.
2. 충돌(강의실 중복, 정원 초과)은 숨기지 않고 바로 보인다.
3. 휴대폰에서 한 손으로 확인 가능한 밀도.
