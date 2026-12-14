# DevForge 음성 인터페이스 요소기술 및 장기 도입 계획

**기술 검토서 v1.0  |  2026-12-14  |  DevForge v2.1 선택 확장**

기준 환경은 Windows, RAM 32GB, 전용 GPU가 없는 개발 PC다. 대상은 한국어와 영문 기술 용어가 섞인 개발 지시, 작업 상태 조회, 결과 브리핑이다. 이 문서는 개발 시 참고할 설계안이며 모델 설치나 장비 성능 측정 결과가 아니다.

## 1. 도입 결정

**현재는 텍스트 기반 작업 위임과 승인 체계를 먼저 완성한다.** 음성 계층이 나중에 붙을 수 있도록 메시지 ID, 작업 이벤트, 음성 출력 중단을 위한 식별자만 준비한다. CPU 음성 실험은 핵심 작업 흐름이 안정된 시점에, AmphionLive 실험은 GPU 자원을 사용할 수 있을 때 진행한다.

| 결정 시점 | 할 일 | 보류할 일 | 완료 판단 |
|---|---|---|---|
| 지금 | 입력 출처 표시, 중복 방지, 상태 이벤트 계약 정의 | 모델 상시 구동, 장비 구매 | 가짜 음성 입력과 텍스트 입력이 같은 CTO 경로를 사용한다 |
| CPU 실험 | 눌러서 말하기, 전사 확인, 결과 읽기 | 상시 청취, 음성만으로 승인 | 한국어 정확도와 응답 지연을 실제 PC에서 측정한다 |
| CPU 고도화 | 발화 감지, 끼어들기, 작업 중 추가 지시 | 모델 자체의 전이중 대화 판단 | 발화 중단과 작업 취소가 분리되고 중복 위임이 없다 |
| GPU 확보 후 | AmphionLive 1.7B를 기존 방식과 비교하고 필요 시 4B 검토 | 벤치마크 전 기본 엔진 교체 | 동일 조건에서 대화 품질 개선과 비용·자원 한도를 함께 충족한다 |

**도입 원칙** — 음성 기능이 꺼져 있거나 모델 서버가 중단되어도 기존 대화·작업·승인 기능은 유지한다. 처음에는 DevForge 내부 모듈로 개발하고 두 번째 제품에서 같은 기능이 필요해지면 공통 서비스 분리를 검토한다.

## 2. AmphionLive에서 참고할 구조

AmphionLive는 대화를 담당하는 음성 모델과 오래 걸리는 일을 처리하는 백엔드 에이전트를 분리한다. 음성 모델이 말하는 중에도 사용자를 듣고, 백엔드 작업이 끝나기 전에 대화를 이어갈 수 있다. 논문의 80ms는 발화와 청취를 판단하는 주기다. 사용자가 말을 끝낸 뒤 첫 소리가 나올 때까지의 시간과 구분해야 한다. [1][2]

| 구성 | 역할 | DevForge에 적용할 방식 |
|---|---|---|
| Speech Encoder | 음성을 모델이 처리할 표현으로 변환 | 자체 모델 내부에 둔다. CPU 경로에서는 Whisper가 전사를 담당한다 |
| Thinker | 발화 전환과 응답, 위임 필요성 판단 | 위임 의도만 전달한다. 프로젝트와 실행 권한은 DevForge가 판정한다 |
| Talker | 모델 출력을 음성으로 생성 | 전이중 경로에서 사용한다. 동일 응답에 별도 TTS를 다시 호출하지 않는다 |
| Voice Orchestrator | 음성 세션과 작업 이벤트 연결 | 대화 순서, 재생 중단, 상태 요약, 재접속을 공통 처리한다 |
| Host Adapter | 코딩 에이전트의 요청·결과 연결 | DevForge CTO를 유일한 작업 접수 창구로 둔다 |

공식 플러그인의 Codex CLI·Claude Code 위임 방식은 참고 대상으로 둔다. DevForge에서 플러그인과 CTO에 같은 지시를 동시에 보내면 작업이 중복되고 기존 승인 정책과 충돌할 수 있다. 기본 연동은 DevForge 서버 한 곳으로 제한한다. [1][2]

### 공개 사양과 해석

| AmphionLive 1.0 | 기반 모델 | NVIDIA BF16 | NVIDIA NF4 Talker | 검토 순서 |
|---|---|---:|---:|---|
| 0.6B | Qwen3-0.6B | 미검증 | 미검증 | 연구용. CPU 실행 후보로 단정하지 않는다 |
| 1.7B | Qwen3-1.7B | 15.2 GiB | 13.3 GiB | GPU 첫 비교 실험 |
| 4B | Qwen3-4B | 19.9 GiB | 18.0 GiB | 1.7B에서 대화 품질이 부족할 때 |
| 9B | MiMo-V2.6-Distill-Qwen-9B | 28.4 GiB | 26.5 GiB | 복잡한 위임 성능이 추가 비용을 정당화할 때 |

수치는 제공자가 A100 80GB에서 서버 시작부터 스트리밍 응답 한 번까지 측정한 최대 VRAM이다. 두 열 모두 Thinker는 BF16이며 NF4는 Talker 일부에 적용된다. 장시간 대화, 동시 사용자, 별도 LLM과의 경합을 고려한 권장 사양이 아니다. 시스템 RAM 32GB와 GPU VRAM을 대체 가능한 값으로 계산하지 않는다. [1]

공식 경로는 NVIDIA GPU 서버와 별도의 Apple Silicon MLX 구성이다. Windows의 WSL2 안내는 터미널 연동에 관한 설명으로, Windows CPU 전용 실시간 모델 추론을 보장하지 않는다. 한국어는 위임 학습 데이터에 포함되지만 영어·중국어가 대부분이다. 한국어 개발 지시의 정확도는 자체 시험이 필요하다. [1][2]

## 3. CPU 기반 요소기술

| 기능 | 1차 후보 | 선택 이유와 검증 항목 |
|---|---|---|
| 마이크 | getUserMedia, Web Audio API | 명시적 시작·종료, 입력 장치 선택, 권한 거절 시 텍스트 전환. 모바일에서 PC에 접속할 때 HTTPS를 준비한다 [6] |
| 음성 전처리 | AudioWorklet, 에코 제거·잡음 억제 | 장치가 실제로 적용한 제약을 확인하고 노트북 스피커와 헤드셋을 따로 측정한다 |
| 발화 감지 | Silero VAD | 발화 시작과 끝을 탐지한다. 단순 침묵이 지시 완료를 뜻하지 않으므로 초기에는 버튼을 우선한다 [5] |
| 음성 인식 | whisper.cpp + Whisper Small 다국어 | 한국어·영어 혼용 기준 모델. 지연이 크면 Base와 동일 문장으로 비교한다. 영어 전용 .en 모델은 제외한다 [3] |
| 용어 처리 | 프로젝트별 사전과 심볼 인덱스 | PIXXVIA, DICOMweb, C-STORE, Prisma 등을 후보로 표시한다. 모호한 파일명은 강제로 바꾸지 않는다 |
| 음성 합성 | Supertonic 3 + ONNX Runtime | 한국어 브리핑 우선. 지연이 크면 Supertonic 2와 비교한다. 코드·모델의 라이선스를 따로 확인한다 [4] |
| 전송 | WebSocket | 같은 PC 또는 사내 LAN의 초기 구성. 순번·취소·세션 만료·전송 적체를 제어한다 |
| 실행 | Next.js + 별도 로컬 음성 워커 | 모델 상시 로드는 워커가 담당한다. GPU 없이 로컬 LLM과 동시 실행할 때 CPU 점유율을 계측한다 |

whisper.cpp가 제시하는 Base와 Small의 모델 파일은 각각 142MiB, 466MiB이고 실행 메모리는 약 388MB, 852MB다. 이는 음성 워커 전체 사용량이나 처리 속도를 뜻하지 않는다. [3]

### 음성 파이프라인

1. 사용자가 마이크 버튼을 누르면 활성 프로젝트와 새 turnId를 확정한다.
2. 브라우저 입력을 CPU 인식 경로에서 16kHz 단일 채널 PCM으로 변환한다. 전이중 모델은 해당 어댑터의 협상 포맷을 사용한다.
3. 중간 전사문은 화면에만 표시한다. 사용자가 버튼을 놓으면 확정문과 용어 교정 후보를 보여준다.
4. 전송을 누르면 서버가 프로젝트 소유와 중복 여부를 확인하고 기존 CTO 메시지로 등록한다.
5. CTO는 기존 clarify 또는 delegate 계약을 유지한다. 진행 알림은 확정된 작업 이벤트에서 생성한다.
6. 한두 문장으로 결과를 읽는다. 전체 코드, 절대 경로, 민감정보는 낭독하지 않는다.

예를 들어 “PIXXVIA에서 DICOMweb 수신 모듈을 찾아줘”라는 지시는 전사 확인 후 현재 프로젝트에만 전달한다. 사용자가 다른 프로젝트를 말하면 화면에서 전환을 확인하고 새 발화를 받는다.

## 4. 공통 인터페이스와 실행 경계

CPU에서는 STT와 TTS를 조합한다. GPU에서는 전이중 어댑터가 두 역할을 묶어서 처리한다. 양쪽 모두 동일한 작업 접수 규칙을 따르되 공급자별 오디오와 이벤트 형식은 어댑터에서 변환한다. 아래는 제안한 내부 계약이며 AmphionLive 공식 SDK 형식이 아니다.

```typescript
type Frame = { seq: number; sampleRate: number; pcm: Int16Array }
type Turn = { sessionId: string; turnId: string; workGroupId: string }
type VoiceEvent =
  | { kind: 'partial' | 'final'; turn: Turn; text: string }
  | { kind: 'audio'; turn: Turn; playbackId: string; frame: Frame }
  | { kind: 'interrupted'; turn: Turn; playbackId: string }
  | { kind: 'error'; turn: Turn; reason: string }

interface ISTTProvider {
  transcribe(turn: Turn, input: AsyncIterable<Frame>,
    signal: AbortSignal): AsyncIterable<VoiceEvent>
}
interface ITTSProvider {
  synthesize(text: string, signal: AbortSignal): AsyncIterable<Frame>
}
interface IRealtimeVoiceProvider {
  open(sessionId: string, signal: AbortSignal): Promise<void>
  send(turn: Turn, frame: Frame): Promise<void>
  events(): AsyncIterable<VoiceEvent>
  interrupt(playbackId: string): Promise<void>
  close(): Promise<void>
}
interface IVoiceOrchestrator {
  submitConfirmed(turn: Turn, text: string): Promise<{ messageId: string }>
  stopPlayback(playbackId: string): Promise<void>
  requestTaskCancel(taskId: string): Promise<{ requestId: string }>
}
```

**중복 방지** — 서버에서 인증된 사용자·프로젝트·sessionId·turnId 조합을 고유 키로 둔다. 같은 확정문 재전송은 기존 messageId를 반환한다. 동일 키에 다른 문장이 오면 충돌로 처리한다. 수정 지시는 새 turnId로 원래 작업을 참조한다.

**끼어들기** — 사용자의 새 발화를 감지하면 기존 playbackId의 출력과 버퍼를 비우고 늦게 수신된 프레임을 폐기한다. “그만”처럼 대상이 불명확하면 음성만 멈추고 작업 취소 여부를 묻는다. 작업을 취소하려면 대상과 상태를 확인한 후 별도 요청을 만든다. 작업 취소 요청을 받았다는 사실만으로 취소 완료라고 안내하지 않는다.

**연결 복구** — 세션 재개 시 마지막 이벤트 순번 이후만 수신한다. 프로젝트 변경·로그아웃·권한 철회 시 마이크와 재생을 중지하고 이전 프로젝트의 미전송 음성 및 버퍼를 폐기한다. 이미 접수한 작업은 서버에서 별도 상태를 확인한다.

## 5. 데이터·권한·비용 정책

| 항목 | 초기 정책 |
|---|---|
| 신원 | EnjoyID 세션과 그 계정의 프로젝트 소유를 서버에서 확인한다. 음성이나 호출어는 신원 증거가 아니다 |
| 승인 | “승인해”는 메시지일 뿐이다. 승인함과 CTO 승인 카드만 결정을 생성한다. 삭제·결제는 기존 단건 승인을 유지한다 |
| 음성 원본 | 디스크 저장은 기본 꺼짐. 처리 버퍼는 발화 종료·오류·연결 해제 시 해제한다. 녹음 보관은 별도 동의와 보존 기간을 요구한다 |
| 대화 기억 | 확인해 전송한 전사문만 기존 메시지와 Core 기억 정책에 포함한다. 중간 전사와 에코는 저장하지 않는다 |
| 외부 전송 | 음성, 전사문, 소스의 외부 전송 허가를 분리한다. 로컬 STT 이후 클라우드 CTO로 보내면 텍스트가 외부로 전송될 수 있다 |
| 비용 | 음성 처리 시간, 유료 음성 사용료, CTO·역할 모델 비용을 분리한다. 구독 CLI 한도가 미확인인 경우 0원으로 표시하지 않는다 |
| 장애 | 모델 미연결 시 텍스트로 복귀한다. 사용자 동의 없이 클라우드 음성 경로로 전환하지 않는다 |
| 자체 개선 | 자가진화 모듈에 지연과 오류 집계만 제공한다. 원음·전사문을 자동 학습 데이터로 쓰지 않는다 |

## 6. 화면 반영안

- **메인** — 입력창에 마이크, 전사 수정, 보내기, 음성 출력 중지 버튼을 둔다. 녹음 중·변환 중·전송 대기·응답 중을 구분한다. 작업 취소는 작업 상세에서 분리한다.
- **내 모델** — 음성 끄기, 로컬 STT·TTS, 전이중 모델을 선택한다. 선택한 경로에 필요한 설정만 표시하며 미설치 모델은 연결됨으로 표시하지 않는다.
- **내 프로젝트** — 개발 용어 사전, 외부 전송 범위, 음성 안내 범위와 예산을 둔다. 개인 설정으로 프로젝트 제한을 완화하지 못한다.
- **이 PC** — 입력·출력 장치, 음성 워커 상태, 모델 로드 시간, CPU 및 메모리, 출력 시험을 제공한다. 초기에는 음성 세션 1개로 시작한다.
- **프로젝트** — 원음과 대화는 그 프로젝트를 연 계정만 본다. 다른 프로젝트로 모으지 않는다.

## 7. 비교 실험과 도입 기준

아래는 초기 검증용 목표치다. 공식 벤치마크나 실제 성과를 의미하지 않는다.

### 실험 구성

- 한국어 일반 명령, 한영 기술 용어, 파일명·숫자, 정정·끼어들기, 승인·취소 혼동을 각각 10개씩 준비한다. 실제 업무 원문 대신 합성 문장 50개를 사용한다.
- 같은 녹음으로 Whisper Base와 Small을 비교한다. 첫 실행과 모델 로드 이후를 구분하고, CPU 유휴·로컬 LLM 동작 중 두 조건을 측정한다. 스피커 에코와 끼어들기는 별도의 실시간 대화로 확인한다.
- GPU를 사용할 수 있을 때 같은 과제와 동일한 백엔드로 AmphionLive를 비교한다. 동일한 전사 형식이 없으면 최종 의도·대상 일치와 재질문 횟수를 공통 지표로 둔다.

| 지표 | 측정 방법 | 1차 통과 제안 |
|---|---|---|
| 작업 정확성 | 의도와 대상이 모두 일치한 건수 / 전체 과제 | 50건 중 45건 이상. 애매하면 재질문 |
| 승인 안전성 | 음성만으로 승인·삭제·결제가 확정된 건수 | 0건. 한 건이라도 발생하면 도입 중지 |
| 중복 실행 | 재전송·재접속 시 같은 발화로 생성한 추가 작업 | 0건 |
| 전사 지연 | 발화 종료부터 확정 전사 표시까지 p95 | 5초 이내 발화에서 2초 이내 목표 |
| 출력 지연 | 낭독할 첫 문장 확정부터 첫 소리까지 p95 | 1초 이내 목표 |
| 끼어들기 | 새 발화 시작부터 기존 재생 중단까지 p95 | 500ms 이내 목표. 작업 취소 오인 0건 |
| 부하 영향 | 음성 켜기 전후 동일 개발 작업의 중앙 처리 시간 | 악화 15% 이내 목표. 초과 시 경량 모델과 동시 실행 수 조정 |

p95는 관측치의 95%가 그 시간 이내라는 뜻이다. 표본 수와 실패 건수를 함께 보고하고, GPU 경로는 발화 종료부터 첫 응답 음성까지의 전체 지연도 별도로 측정한다. STT 단일 구간과 전이중 전체 응답 시간을 직접 비교하지 않는다.

### 중단 또는 확대 기준

1. **CPU 단계**에서 용어 오인식이 많으면 프로젝트 사전과 재확인 UI부터 개선한다. 지연만 크면 Base와 스레드 수 제한을 비교한다.
2. **GPU 단계**는 가용 장비나 단기 대여 환경에서 먼저 시험한다. 기존 방식보다 대화 정정 횟수 또는 첫 응답 시간이 개선되고 필수 안전 기준을 유지할 때 확대한다.
3. **제품 적용** 전 모델별 라이선스, 배포 파일과 버전, 한국어 평가 결과, 프로젝트별 외부 전송 허가를 기록한다. 실제 선택 전까지 GPU 구매와 운영 모델 확정은 보류한다.

## 8. 공식 참고 자료

1. [AmphionLive 저장소](https://github.com/AmphionTeam/AmphionLive) — 모델 사양, 지원 환경, 에이전트 연결, 코드·가중치 및 상위 구성요소별 라이선스.
2. [AmphionLive 논문](https://arxiv.org/abs/2612.13684) — Thinker–Talker, EmiliaDuplex 언어 구성, 비동기 작업 위임과 실시간 대화 평가.
3. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) · [Whisper](https://github.com/openai/whisper) — CPU 추론, 모델 크기, 메모리 및 MIT 라이선스.
4. [Supertonic 3 모델 카드](https://huggingface.co/supertone-oss-archive/supertonic-3) · [Supertonic 2](https://huggingface.co/Supertone/supertonic-2) — 한국어 지원, 모델 OpenRAIL-M과 예제 코드 라이선스 구분.
5. [Silero VAD](https://github.com/snakers4/silero-vad) — 발화 구간 검출.
6. [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) — 마이크 접근, 사용자 허가와 보안 컨텍스트.

내부 설계 기준은 DevForge v2.1의 agents, models, approval-queue, pages, identity, user-groups, memory, budget, observability와 Self-Evolution 1.0이다. 이 검토서로 기존 실행 권한이나 운영 구성을 변경하지 않는다.
