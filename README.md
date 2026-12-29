# n8n 마케팅 자동화 따라하기 · 출시 알림 신청과 채널별 성과

> **기준 버전:** n8n **2.50.20** (2026-12-24 출시, npm `latest`. 같은 시점 `stable`은 2.49.9)
> **확인 날짜:** 2026-12-27
> 버튼 위치는 화면 크기나 버전에 따라 조금 다를 수 있습니다.

## 오늘의 전체 그림

![오늘의 전체 그림: 손님이 신청하면 n8n이 정리·저장·메일 발송을 하고, 사장님은 채널별 성적표를 받습니다](images/00-overview.png)

**한 줄로 말하면:** 손님이 유튜브나 QR 링크로 들어와 신청하면, n8n이 신청 명단을 깔끔하게 정리하고 확인 메일을 보내며, 어느 광고가 신청을 잘 받았는지 숫자로 알려 줍니다.

**오늘 나오는 낯선 단어**

| 단어 | 쉽게 말하면 |
|---|---|
| n8n | 정해 둔 순서대로 일을 대신 해 주는 **자동화 직원** |
| 워크플로 | 그 직원에게 주는 **업무 순서표** |
| Docker | 프로그램을 설치 걱정 없이 띄우는 **포장 상자** |
| Data tables | n8n 안에 있는 **신청 명단 장부** |
| 유입 경로(source) | 손님이 **어디서 왔는지**(유튜브, QR) |
| 신청률 | 들어온 손님 중 **실제로 신청한 비율** |

**핵심 질문:** 신청이 더 많이 들어온 채널과, 방문 대비 신청을 더 잘 만든 채널은 같을까요?

**오늘 만드는 것**

| 교시 | 워크플로 | 하는 일 |
|---|---|---|
| 1교시 | `1교시 출시 알림 신청 저장` | 폼 입력을 정리(공백 제거·소문자)하고, 처음 신청한 이메일만 저장합니다 |
| 2교시 | `2교시 실습 데이터 넣기` | 리포트용 가상 신청·방문 데이터를 한 번에 넣습니다 |
| 2교시 | `2교시 채널별 리포트` | 오늘(서울 기준) 채널별 고유 신청 수와 신청률을 계산합니다 |
| 확장 | 소개 페이지(nginx) | 유입 경로를 링크 주소로 넘겨 n8n 폼을 미리 채웁니다 |
| 확장 | 신청 확인 메일(Mailpit) | 처음 신청한 사람에게만 확인 메일을 자동으로 보냅니다 |
| 복습 | 완성본(`solution` 폴더) | 막혔을 때 가져와서 바로 돌려 보고 내 것과 비교합니다 |
| 테스트 | 통합 테스트(Playwright) | 명령 한 줄로 신청·중복·메일이 잘 되는지 자동으로 확인합니다 |

**저장소:** n8n에 들어 있는 **Data tables**를 사용합니다. Docker로 n8n만 띄우면 바로 쓸 수 있고, 구글 계정 인증이 필요 없습니다. 데이터는 n8n 볼륨 안에 함께 저장됩니다. 구글 시트로 하는 방법은 [부록](#부록-구글-시트로-바꾸기)에 있습니다.

> 예시 데이터는 모두 실습용 가상 데이터입니다. 실제 개인정보를 넣거나 폼을 외부에 공개하지 마십시오.

---

## 0. 준비물

- Docker Desktop(Windows·Mac) 또는 Docker Engine + Compose(리눅스). 터미널에서 확인합니다.

```bash
docker --version
docker compose version
```

- 브라우저(Chrome 권장)
- 5678번 포트가 비어 있어야 합니다.

---

## 1. Docker Compose로 n8n 설치하기

### 1-1. 저장소 받기

터미널에서 저장소를 내려받고 폴더로 들어갑니다.

```bash
git clone https://github.com/SurvivalCodingCampus/n8n-marketing-automation.git
cd n8n-marketing-automation
```

git이 익숙하지 않으면 [저장소 페이지](https://github.com/SurvivalCodingCampus/n8n-marketing-automation)에서 **Code → Download ZIP**으로 받아 압축을 풀어도 됩니다.

받은 폴더는 다음과 같습니다.

```
n8n-marketing-automation/
├── README.md             ← 지금 보고 있는 따라하기 문서
├── docker-compose.yml    ← n8n·소개 페이지·메일 서버를 한 번에 띄우는 설정
├── site/
│   └── index.html        ← 7장 소개 페이지
├── solution/             ← 완성본 워크플로 (9장)
├── tests/                ← Playwright 통합 테스트 (10장)
├── .env.example          ← 테스트용 API 키 자리 (10장)
└── images/               ← 문서의 그림
```

`docker-compose.yml`에는 세 서비스가 들어 있습니다. 1~6장에서는 `n8n`만 쓰고, `landing`(7장)과 `mailpit`(8장)은 확장 실습에서 씁니다. 10장 통합 테스트용 `e2e` 서비스도 있지만, 부를 때만 실행됩니다. n8n 부분은 다음과 같습니다.

```yaml
services:
  # n8n: 자동화 직원 (1·2교시)
  n8n:
    image: docker.n8n.io/n8nio/n8n:2.50.20   # 반 전체가 같은 버전을 쓰도록 고정
    container_name: n8n
    restart: unless-stopped
    ports:
      - "5678:5678"
    environment:
      - GENERIC_TIMEZONE=Asia/Seoul   # 스케줄·$now 기준 시간대
      - TZ=Asia/Seoul                 # 컨테이너 시스템 시간대
      - N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true
    volumes:
      - n8n_data:/home/node/.n8n      # 워크플로·계정·자격증명·Data tables가 모두 여기에 저장됨

volumes:
  n8n_data:
```

**이 파일에서 중요한 줄**

- `volumes: - n8n_data:/home/node/.n8n`: 컨테이너를 지워도 데이터는 `n8n_data`라는 Docker 볼륨에 남습니다. n8n은 기본으로 이 폴더 안의 SQLite 파일에 워크플로, 오너 계정, 자격증명, **Data tables 내용까지** 저장합니다.
- `restart: unless-stopped`: Docker Desktop을 다시 켜면 n8n도 자동으로 다시 켜집니다.
- 이미지 태그: 공식 문서 예시는 `n8nio/n8n`(Docker Hub)이고, 같은 이미지가 `docker.n8n.io/n8nio/n8n`으로도 배포됩니다. 한쪽이 받아지지 않으면 다른 쪽으로 바꿉니다. 버전 태그 `2.50.20`이 없다는 오류가 나면 `:stable`로 바꿔도 이 실습은 그대로 진행됩니다.

### 1-2. 실행하기

```bash
docker compose up -d
docker compose logs -f n8n
```

`n8n`, `landing`, `mailpit` 세 컨테이너가 함께 실행됩니다. 로그에 `Editor is now accessible via:`와 `http://localhost:5678`이 보이면 `Ctrl + C`로 로그 보기를 끝냅니다. n8n은 계속 실행됩니다.

### 1-3. 첫 접속과 오너 계정 만들기

1. 브라우저에서 **http://localhost:5678** 을 엽니다.
2. **Set up owner account** 화면에서 이메일, 이름, 비밀번호를 입력하고 **Next**를 누릅니다. 이 계정이 이 n8n의 관리자입니다. 실제 메일이 오지 않으므로 기억하기 쉬운 값을 씁니다.
3. 이어지는 설문(회사, 역할 등)은 건너뛰어도 됩니다.
4. 무료 라이선스 키 안내가 나오면 건너뛰어도 됩니다. 이 실습은 키 없이 진행됩니다.

### 1-4. 껐다 켜도 데이터가 남는지 확인하기 (꼭 해 보기)

1교시를 마친 뒤에 하면 더 확실합니다.

```bash
docker compose down      # 컨테이너 삭제 (볼륨은 남음)
docker compose up -d     # 다시 실행
```

다시 http://localhost:5678 에 접속하면 **로그인 화면**이 나옵니다. 오너 계정이 남아 있다는 뜻입니다. 로그인하면 워크플로와 Data tables 내용이 그대로 있어야 합니다.

볼륨이 있는지 직접 보려면 다음 명령을 씁니다.

```bash
docker volume ls          # n8n-marketing-automation_n8n_data 가 보이면 정상
```

> ⚠️ **`docker compose down -v`는 쓰지 마십시오.** `-v`는 볼륨까지 지워서 워크플로, 계정, 자격증명, Data tables 데이터가 **모두 사라집니다.** 처음부터 다시 하고 싶을 때만 씁니다.

### 1-5. 자주 쓰는 명령

| 하고 싶은 것 | 명령 |
|---|---|
| 잠깐 멈추기 / 다시 켜기 | `docker compose stop` / `docker compose start` |
| 로그 보기 | `docker compose logs -f n8n` |
| 버전 올리기 | 파일의 태그를 바꾼 뒤 `docker compose pull` → `docker compose up -d` (데이터 유지) |

### 1-6. 설치에서 막힐 때

- **`port is already allocated`**: 5678(또는 8080, 8025)을 다른 프로그램이 쓰고 있습니다. `docker-compose.yml`에서 해당 서비스의 `ports` 왼쪽 숫자를 바꿉니다. 예를 들어 n8n을 `"5679:5678"`로 바꾸면 http://localhost:5679 로 접속합니다.
- **다른 PC에서 `http://내IP:5678`로 접속하면 로그인이 안 됨**: 보안 쿠키 때문입니다. 수업에서는 각자 자기 PC의 `localhost`로 접속합니다.
- **Windows에서 `docker` 명령이 없다고 나옴**: Docker Desktop이 켜져 있는지 확인합니다.

---

## 2. Data tables 두 개 만들기

n8n 첫 화면(Overview)에서 **Data tables** 탭을 열고, 오른쪽 위 버튼에서 **Create data table**을 고른 뒤 **From scratch**로 만듭니다. 열은 표 화면 오른쪽 위 **Add Column**으로 추가합니다.

**표 1: `signups` (신청)**

| 열 이름 | 타입 | 예시 값 |
|---|---|---|
| `received_at` | String | `2027-01-14T13:20:58.928+09:00` |
| `email_key` | String | `mina@example.invalid` |
| `source` | String | `youtube` |

**표 2: `visits` (방문, 2교시에 사용)**

| 열 이름 | 타입 | 예시 값 |
|---|---|---|
| `date_kst` | String | `2027-01-14` |
| `source` | String | `youtube` |
| `visits` | Number | `100` |

- 열 이름은 **철자까지 똑같이** 만듭니다. 뒤에서 이름으로 자동 매핑합니다.
- `id`, `createdAt`, `updatedAt` 열은 n8n이 자동으로 붙입니다.
- `received_at`을 Date가 아닌 String으로 두는 이유: 서울 시간(`+09:00`)이 그대로 보여서 2교시에 날짜를 자를 때 헷갈리지 않습니다.

---

## 3. 1교시 · 신청 수집 자동화 (50분)

**완성 화면**

![1교시 완성 워크플로](images/01-lesson1-workflow.png)

### 3-1. 도입 (5분)

세민 과정 페이지에서 고용24로 넘어가는 버튼을 예로 듭니다. 버튼 클릭은 신청 완료가 아닙니다. 오늘도 **방문 → 폼 제출 → 중복을 제거한 신청**을 구분합니다.

### 3-2. 먼저 연결하기: 폼 → 표 저장 (10분)

**① 새 워크플로 만들기**

1. 왼쪽 위 **+** 또는 Overview의 **Create workflow**를 누릅니다.
2. 왼쪽 위 이름을 `1교시 출시 알림 신청 저장`으로 바꿉니다.

**② Form Trigger 넣기**

1. 캔버스 가운데 **+**(Add first step)를 누르고 `form`을 검색해 **n8n Form Trigger**를 고릅니다(목록에서 n8n Form 아래 트리거로 보일 수도 있습니다).
2. 다음처럼 채웁니다.

| 항목 | 값 |
|---|---|
| Form Title | `출시 알림 신청` |
| Form Description | `실습용 가상 데이터만 입력하세요` |

3. **Add Form Element**를 눌러 첫 번째 필드를 만듭니다.

| 항목 | 값 |
|---|---|
| Label | `이메일` |
| Element Type | **Text Input** ← Email이 아니라 Text Input입니다! |
| Custom Field Name | `email` |
| Required Field | 켬 |

> **왜 Email 타입이 아닌가요?** Email 타입은 브라우저가 `not-an-email`을 제출 전에 막아 버려서, 우리가 만들 서버 쪽 검증(IF)을 시험할 수 없습니다.

4. **Add Form Element**를 한 번 더 눌러 두 번째 필드를 만듭니다.

| 항목 | 값 |
|---|---|
| Label | `유입 경로` |
| Element Type | **Dropdown** |
| Custom Field Name | `source` |
| Field Options | **Add Field Option**을 두 번 눌러 `youtube`, `qr` |
| Required Field | 켬 |

5. 아래 **Options** → **Add option** → **Form Path**를 골라 `launch-signup`을 입력합니다. 폼 주소가 짧아집니다.

> **Custom Field Name을 꼭 넣으십시오.** 비워 두면 출력 키가 `이메일`, `유입 경로` 같은 한글 라벨이 되어 뒤의 식이 길어집니다.

완성된 Form Trigger 설정 화면입니다. 위쪽 **Form URLs**에서 Test URL과 Production URL을 바꿔 볼 수 있습니다.

![Form Trigger 설정](images/03-node-form-trigger.png)

**③ Data table: Insert row 넣기**

1. Form Trigger 오른쪽 **+**를 누르고 `data table`을 검색해 **Data table** → **Insert row**를 고릅니다.
2. **Data table**: **From List**에서 `signups`를 고릅니다(**By Name**으로 바꿔 `signups`를 직접 적어도 됩니다).
3. **Mapping Column Mode**를 **Map Each Column Manually**로 바꾸고 아래처럼 입력합니다. 왼쪽 INPUT 패널의 필드를 끌어다 놓아도 됩니다.

| 열 | 값(식) |
|---|---|
| `received_at` | `{{ $json.submittedAt }}` |
| `email_key` | `{{ $json.email }}` |
| `source` | `{{ $json.source }}` |

**④ 테스트**

1. 캔버스 아래 가운데 **Execute** 버튼(Execute workflow)을 누릅니다. 테스트 폼이 새 탭에 열립니다. 열리지 않으면 Form Trigger 노드를 열고 **Test URL**(`http://localhost:5678/form-test/launch-signup`)을 새 탭에 붙여 넣습니다.

![테스트 폼 화면](images/02-lesson1-form.png)

2. `test@example.invalid` / `youtube`를 제출합니다.
3. 캔버스의 두 노드에 초록 체크가 생기고, **Data tables → signups**에 한 행이 보이면 성공입니다.
4. 다음 단계 검증을 위해 **이 테스트 행은 지웁니다**(행 왼쪽 체크박스 선택 → 삭제).

> **Test URL과 Production URL**
> - **Test URL** (`/form-test/...`): Execute를 누를 때마다 **한 번** 받습니다. 결과가 편집기 화면에 바로 보입니다.
> - **Production URL** (`/form/...`): 워크플로를 **Publish**해야 켜집니다. 여러 번 받을 수 있고, 결과는 **Executions** 탭에서 봅니다.
> - 주소 뒤에 `?source=qr` 같은 쿼리를 붙여 필드를 자동으로 채우는 기능은 **Production URL에서만** 됩니다. 오늘은 드롭다운으로 직접 고릅니다(확장 실습에서 다룹니다).

### 3-3. 분기 추가: 정리 → 검증 → 중복 확인 → 저장 (20분)

완성 모양은 다음과 같습니다.

```
On form submission → Edit Fields → 입력 검증(IF) ─true→ 기존 신청이 없으면(Data table) → Insert row
                                              └false→ (아무것도 안 함)
```

**① 연결 끊고 Edit Fields 넣기**

1. Form Trigger와 Insert row 사이 연결선에 마우스를 올려 **+**를 누르고 `edit fields`를 검색해 **Edit Fields (Set)**를 넣습니다.
2. **Mode**: Manual Mapping
3. **Add Field**를 세 번 눌러 아래처럼 만듭니다. 값 칸에 `{{`를 입력하면 식 모드로 바뀝니다.

| Name | Type | Value |
|---|---|---|
| `received_at` | String | `{{ $now.setZone('Asia/Seoul').toISO() }}` |
| `email_key` | String | `{{ $json.email.trim().toLowerCase() }}` |
| `source` | String | `{{ $json.source }}` |

4. **Include Other Input Fields**는 꺼 둔 상태(기본값) 그대로 둡니다. 그래야 출력에 이 세 필드만 남습니다.

![Edit Fields 설정](images/04-node-edit-fields.png)

- `trim()`은 앞뒤 공백을 지우고, `toLowerCase()`는 소문자로 바꿉니다. `  MINA@EXAMPLE.INVALID  `가 `mina@example.invalid`가 됩니다.
- `received_at`은 서울 시각으로 `2027-01-14T13:20:58.928+09:00`처럼 저장됩니다.

**② IF로 입력 검증**

1. Edit Fields 오른쪽에 **If** 노드를 넣고 이름을 `입력 검증`으로 바꿉니다(노드 이름 클릭 또는 F2).
2. **Add condition**으로 조건을 두 개 만듭니다.

| value 1 | 연산자 | value 2 |
|---|---|---|
| `{{ $json.email_key }}` | String → **matches regex** | `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| `{{ $json.source }}` | String → **matches regex** | `^(youtube\|qr)$` |

> 표 안이라 `\|`로 보이지만 실제로 입력할 값은 `^(youtube|qr)$`입니다.

3. 두 조건 사이 연결 방식이 **AND**인지 확인합니다.
4. **false** 출력에는 아무것도 연결하지 않습니다. 잘못된 입력은 여기서 멈춥니다.

![IF 입력 검증 설정](images/05-node-if.png)

**③ Data table: If row does not exist (중복 확인)**

1. IF의 **true** 출력에서 **+** → `data table` → **If row does not exist**를 고릅니다. 이름은 `기존 신청이 없으면`으로 바꿉니다.
2. **Data table**: `signups`
3. **Must Match**: All Conditions
4. **Conditions** → **Add Condition**

| Column | Condition | Value |
|---|---|---|
| `email_key` | Equals | `{{ $json.email_key }}` |

![If Row Does Not Exist 설정](images/06-node-if-row-does-not-exist.png)

이 노드는 같은 `email_key`가 표에 **없을 때만** 입력을 그대로 다음으로 넘기고, 있으면 아무것도 넘기지 않습니다. 그래서 기존 행을 덮어쓰지 않습니다.

> 구글 시트 버전(부록)에서는 이 한 노드가 `Get Row(s)` + `Always Output Data` + `IF` 세 단계가 됩니다. 같은 일을 하는 것입니다.

**④ Insert row 다시 연결하고 자동 매핑으로 바꾸기**

1. 기존 `Insert row`를 `기존 신청이 없으면` 뒤에 연결합니다. 남는 연결선은 지웁니다.
2. **Mapping Column Mode**를 **Map Automatically**로 바꿉니다. Edit Fields가 만든 세 필드 이름이 열 이름과 똑같아서 그대로 들어갑니다.

![Insert row 설정](images/07-node-insert-row.png)

**⑤ 저장하고 Publish**

1. **Ctrl + S**(Mac은 **Cmd + S**)로 저장합니다.
2. 오른쪽 위 **Publish**를 누릅니다. 버튼이 **Published**로 바뀌면 켜진 것입니다.
3. Form Trigger 노드를 열어 **Form URLs → Production URL**을 확인합니다. `http://localhost:5678/form/launch-signup` 이어야 합니다.

### 3-4. 짝 검증 (15분)

한 명은 Production URL에서 제출하고, 다른 한 명은 **Executions** 탭과 **Data tables → signups**를 확인한 뒤 역할을 바꿉니다. **순서대로** 하나씩 제출합니다.

| 순서 | 이메일 입력값 | 유입 경로 | 기대 결과 |
|---|---|---|---|
| 1 | `mina@example.invalid` | youtube | 행 1개 추가 |
| 2 | `  MINA@EXAMPLE.INVALID  ` (앞뒤 공백 포함) | qr | **추가 없음.** 여전히 1행, source는 `youtube` |
| 3 | `not-an-email` | youtube | **추가 없음.** IF의 false에서 멈춤 |

**확인할 것**

- signups 표에 **한 행**, `email_key = mina@example.invalid`, `source = youtube`(최초 유입)가 있습니다.
- Executions에서 2번 실행을 열면 `기존 신청이 없으면` 노드의 출력이 0개이고, 3번 실행은 `입력 검증`의 false 쪽으로 갔습니다.

> **생각해 볼 점:** "조회한 뒤 추가"하는 방식은 두 사람이 **같은 순간에** 같은 이메일을 보내면 둘 다 "없음"으로 보고 두 행이 생길 수 있습니다. 그래서 실습은 순서대로 제출합니다.

---

## 4. 2교시 · 채널별 리포트 자동화 (50분)

### 4-1. 분모(방문 수)와 실습 데이터 준비 (10분)

실제 Google Analytics 대신 가상 방문 수를 씁니다. 신청과 방문을 비교하려면 **날짜와 채널이 같아야** 합니다. 두 표에 한 번에 넣는 워크플로를 만듭니다.

**완성 화면**

![2교시 실습 데이터 넣기 워크플로](images/09-lesson2-seed-workflow.png)

**① 새 워크플로 `2교시 실습 데이터 넣기`**

1. 첫 노드로 **Trigger manually**(Manual Trigger)를 넣습니다. 캔버스에는 `When clicking ‘Execute workflow’`라는 이름으로 보입니다.
2. 그 오른쪽에 **Code** 노드를 넣고 이름을 `신청 예시 만들기`로 바꿉니다. **Mode**: Run Once for All Items, **Language**: JavaScript. 아래 코드를 통째로 붙여 넣습니다.

```javascript
// 오늘(서울 기준) 날짜로 실습용 가상 신청을 만듭니다. 미나는 1교시에 이미 넣었으므로 빠져 있습니다.
const today = $now.setZone('Asia/Seoul').startOf('day');
const at = (h, m) => today.plus({ hours: h, minutes: m }).toISO();

const rows = [
  { received_at: at(10, 5),  email_key: 'jun@example.invalid',   source: 'youtube' },
  { received_at: at(11, 20), email_key: 'sora@example.invalid',  source: 'youtube' },
  { received_at: at(13, 0),  email_key: 'hana@example.invalid',  source: 'youtube' },
  { received_at: at(15, 45), email_key: 'dami@example.invalid',  source: 'youtube' },
  { received_at: at(18, 30), email_key: 'yuri@example.invalid',  source: 'youtube' },
  { received_at: at(12, 10), email_key: 'kai@example.invalid',   source: 'qr' },
  { received_at: at(16, 40), email_key: 'nara@example.invalid',  source: 'qr' },
  // 경계 테스트: 어제 23:59:59, 내일 00:00:00 → 오늘 리포트에서 빠져야 정상입니다.
  { received_at: today.minus({ seconds: 1 }).toISO(), email_key: 'late@example.invalid',  source: 'youtube' },
  { received_at: today.plus({ days: 1 }).toISO(),     email_key: 'early@example.invalid', source: 'qr' },
];

return rows.map(r => ({ json: r }));
```

3. `신청 예시 만들기` 뒤에 **Data table → Insert row**를 넣습니다. Data table: `signups`, Mapping Column Mode: **Map Automatically**. 이름은 `신청 넣기`로 바꿉니다.
4. Manual Trigger의 출력 점에서 **새 선을 하나 더** 끌어 또 다른 **Code** 노드 `방문 수 만들기`를 연결하고 아래 코드를 붙여 넣습니다.

```javascript
// 오늘(서울 기준) 채널별 방문 수. 실제 Google Analytics 대신 쓰는 가상 값입니다.
const date_kst = $now.setZone('Asia/Seoul').toISODate();

return [
  { json: { date_kst, source: 'youtube', visits: 100 } },
  { json: { date_kst, source: 'qr',      visits: 10 } },
];
```

5. `방문 수 만들기` 뒤에 **Data table → Insert row**(`visits`, Map Automatically)를 넣습니다. 이름은 `방문 넣기`로 바꿉니다.
6. **Execute**를 **한 번만** 누릅니다.

**확인:** signups는 1교시의 미나 1행 + 9행 = **10행**, visits는 **2행**(youtube 100, qr 10)입니다.

![signups 표에 들어간 10행](images/08-datatable-signups.png)

- 9행 중 2행(`late@`, `early@`)은 일부러 **어제 23:59:59**, **내일 00:00:00**으로 넣은 경계 테스트용입니다. 오늘 리포트에서 빠져야 정상입니다.
- 미나의 QR 재신청은 1교시에서 이미 막혔으므로 여기에도 없습니다.
- 두 번 눌러도 리포트의 신청 수는 그대로입니다(고유 이메일로 세기 때문입니다). 그래도 표가 지저분해지므로 한 번만 누릅니다.

> **1교시와 2교시는 같은 날이어야 합니다.** 리포트는 "서울 기준 오늘"을 봅니다. 미나를 다른 날 넣었다면 YouTube가 5건으로 나옵니다. 이때는 리포트 코드의 `REPORT_DATE`를 미나를 넣은 날짜로 바꾸고, 실습 데이터도 그날로 맞춥니다.

### 4-2. 집계 워크플로 만들기 (20분)

**완성 화면** (실행 후, 노드 사이 숫자는 넘어간 항목 수입니다)

![2교시 채널별 리포트 워크플로 실행 결과](images/10-lesson2-report-workflow.png)

**① 새 워크플로 `2교시 채널별 리포트`**

1. **Trigger manually**를 넣습니다.
2. **Data table → Get row(s)**를 넣고 이름을 `신청 행 읽기`로 바꿉니다.
   - Data table: `signups`
   - Conditions: 비워 둡니다(전체)
   - **Return All**: 켭니다
3. **Data table → Get row(s)**를 하나 더 넣고 이름을 `방문 행 읽기`로 바꿉니다.
   - Data table: `visits`, **Return All**: 켭니다
   - 노드 창 위쪽 **Settings** 탭에서 **Execute Once**를 켭니다. 켜면 캔버스의 노드 오른쪽 위에 `1`이 표시됩니다.

> **왜 Execute Once인가요?** 앞 노드가 신청 10행을 넘기면, 이 노드는 기본적으로 **들어온 항목마다** 한 번씩 실행되어 방문 표를 10번 읽습니다. Execute Once를 켜면 한 번만 읽습니다.
> Code 노드에서 Data tables를 직접 읽는 기능은 지원되지 않습니다. 그래서 노드 두 개로 읽고 Code에서 노드 이름으로 꺼내 씁니다. Merge 노드가 필요 없습니다.

4. **Code** 노드를 넣고 이름을 `날짜·채널별 집계`로 바꿉니다. Mode: **Run Once for All Items**. 아래 코드를 붙여 넣습니다. 노드 이름을 다르게 지었다면 코드 안의 `$('신청 행 읽기')`, `$('방문 행 읽기')`도 똑같이 바꿉니다.

```javascript
// 1) 리포트 날짜: 서울 기준 오늘입니다. 다른 날을 보려면 '2027-01-14'처럼 직접 적습니다.
const REPORT_DATE = $now.setZone('Asia/Seoul').toISODate();

// 2) 두 노드의 결과를 노드 이름으로 가져옵니다.
const signups = $('신청 행 읽기').all().map(i => i.json);
const visits  = $('방문 행 읽기').all().map(i => i.json);

// 3) 신청 시각을 서울 날짜로 바꿔, 리포트 날짜(자정 이상 ~ 다음 날 자정 미만)만 남깁니다.
const toKstDate = iso => DateTime.fromISO(iso, { setZone: true }).setZone('Asia/Seoul').toISODate();

// 4) 채널별 '고유' 이메일 수를 셉니다. 같은 이메일은 한 번만 셉니다.
const unique = {};
for (const s of signups) {
  if (!s.received_at || toKstDate(s.received_at) !== REPORT_DATE) continue;
  unique[s.source] ??= new Set();
  unique[s.source].add(s.email_key);
}

// 5) 같은 날짜의 방문 수와 짝지어 신청률을 계산합니다.
const visitMap = {};
for (const v of visits) {
  if (v.date_kst === REPORT_DATE) visitMap[v.source] = Number(v.visits);
}

const sources = [...new Set([...Object.keys(unique), ...Object.keys(visitMap)])].sort();

return sources.map(source => {
  const count = unique[source] ? unique[source].size : 0;
  const v = visitMap[source];
  const rate = v > 0 ? `${Math.round((count / v) * 1000) / 10}%` : '—';
  return { json: { date_kst: REPORT_DATE, source, signups: count, visits: v ?? '—', rate } };
});
```

5. **Execute**를 누르고 Code 노드를 엽니다. 오른쪽 OUTPUT을 **Table** 보기로 바꾸면 아래처럼 보입니다. 화면 출력까지만 해도 오늘 실습은 끝입니다.

![Code 노드 출력 결과](images/11-node-report-code-output.png)

### 4-3. 예상값과 대조 (15분)

| date_kst | source | signups | visits | rate |
|---|---|---|---|---|
| (오늘) | qr | 2 | 10 | **20%** |
| (오늘) | youtube | 6 | 100 | **6%** |

- **YouTube 6건** = 미나 + 5명입니다. 미나의 QR 재신청은 들어가지 않습니다.
- **QR 2건** = kai, nara입니다. 내일 00:00:00의 `early@`는 빠집니다.
- 어제 23:59:59의 `late@`도 빠집니다. **서울 기준 자정 이상, 다음 날 자정 미만**만 셉니다.
- 방문 수가 0이거나 없으면 rate는 `—`로 나옵니다. 시험해 보려면 visits 표에서 qr 행을 지우고 다시 실행합니다.

**확장(시간이 남으면):** 리포트를 `daily_report` 같은 표에 저장하려면 Code 뒤에 **Data table → Upsert row(s)**를 붙이고 `date_kst`와 `source` 두 열을 조건으로 씁니다. 같은 날 여러 번 실행해도 요약 행이 늘지 않습니다.

### 4-4. 해석 (5분)

- "신청 수가 더 많은 쪽은?" → **YouTube** (6 대 2)
- "이번 표본에서 신청률이 더 높은 쪽은?" → **QR** (20% 대 6%)
- 하지만 QR은 방문 10건뿐입니다. 이 정도 표본으로 예산을 옮기기에는 근거가 부족합니다.

---

## 5. 완료 기준과 제출물

- 폼 제출이 signups 표에 저장됩니다.
- 대소문자·공백이 다른 재신청도 **한 행**으로 유지되고, 최초 유입(youtube)이 남습니다.
- `not-an-email`은 저장되지 않습니다.
- 리포트가 YouTube 6% · QR 20%로 나오고, 신청 수와 신청률의 결과가 다른 이유를 설명할 수 있습니다.
- **제출:** 짝 검증 후 signups 표 화면 1장 + 리포트 Code 노드 출력 화면 1장

---

## 6. 자주 막히는 곳

| 증상 | 원인과 해결 |
|---|---|
| 테스트 폼을 두 번째 제출하니 반응이 없음 | Test URL은 Execute 한 번에 **한 번**만 받습니다. 다시 누르거나, Publish 후 Production URL을 씁니다. |
| Production URL로 보냈는데 편집기에 결과가 안 보임 | 정상입니다. **Executions** 탭에서 봅니다. |
| Production URL이 404 | 워크플로를 **Publish**하지 않았거나, Publish 뒤에 수정만 하고 다시 Publish하지 않았습니다. |
| `Cannot read properties of undefined (reading 'trim')` | Form Trigger의 **Custom Field Name**이 `email`이 아닙니다. 노드 출력의 키 이름을 확인합니다. |
| Insert row에서 열이 비어 들어감 | Map Automatically는 이름이 **정확히** 같아야 합니다. Edit Fields의 이름과 표의 열 이름 철자를 맞춥니다. |
| 미나 재신청이 두 행이 됨 | `기존 신청이 없으면`의 Value가 `{{ $json.email_key }}`(정리된 값)인지, 표에 정리 전 값(1단계 테스트 행)이 남아 있지 않은지 확인합니다. |
| 리포트가 아무것도 안 나옴 | signups가 비어 있으면 `신청 행 읽기`가 0개를 내보내 뒤가 멈춥니다. 1교시 데이터를 넣거나, `신청 행 읽기`의 Settings에서 **Always Output Data**를 켭니다. |
| 리포트의 YouTube가 5 | 미나가 다른 날짜로 들어갔습니다. 4-1의 안내대로 `REPORT_DATE`를 맞춥니다. |
| 시간이 9시간 어긋남 | compose 파일에 `GENERIC_TIMEZONE`, `TZ`가 `Asia/Seoul`인지 확인하고 `docker compose up -d`로 다시 띄웁니다. |

---

## 7. 확장 실습 · 채널별 소개 페이지 연결하기 (시간이 남으면)

지금까지는 폼의 드롭다운에서 유입 경로를 직접 골랐습니다. 실제로는 유튜브 설명란 링크와 QR 코드가 **같은 소개 페이지**로 들어오고, 유입 경로는 링크 주소에 담겨 넘어옵니다. 이번에는 Docker로 소개 페이지를 하나 띄워 1교시 폼과 연결합니다. **n8n 워크플로는 하나도 바꾸지 않습니다.**

```
http://localhost:8080/?source=qr  →  [출시 알림 신청하기]  →  http://localhost:5678/form/launch-signup?source=qr
   (QR 코드에 넣을 링크)               버튼 클릭                (유입 경로가 qr로 미리 선택된 n8n 폼)
```

### 7-1. compose 파일의 소개 페이지 서비스

저장소의 `docker-compose.yml`에 이미 `landing` 서비스가 들어 있습니다. 1장에서 `docker compose up -d`를 했다면 벌써 실행 중입니다.

```yaml
  # 소개 페이지 (7장 확장 실습)
  landing:
    image: nginx:alpine
    container_name: landing
    restart: unless-stopped
    ports:
      - "8080:80"
    volumes:
      - ./site:/usr/share/nginx/html:ro   # site 폴더의 HTML을 그대로 보여 줌
```

nginx라는 작은 웹 서버가 `site` 폴더의 파일을 http://localhost:8080 으로 보여 줍니다.

### 7-2. 소개 페이지 HTML 살펴보기

저장소의 `site/index.html`입니다. 10줄 남짓한 HTML입니다.

```html
<!doctype html>
<meta charset="utf-8">
<title>새 앱 출시 알림</title>
<h1>새 앱 출시 알림</h1>
<p>출시되면 가장 먼저 알려 드립니다.</p>
<a id="go" href="#">출시 알림 신청하기</a>
<script>
  // 페이지 주소의 ?source=youtube / ?source=qr 를 n8n 폼 주소에 그대로 넘깁니다.
  const source = new URLSearchParams(location.search).get('source') || 'youtube';
  document.getElementById('go').href =
    `http://localhost:5678/form/launch-signup?source=${source}`;
</script>
```

- `URLSearchParams(location.search).get('source')`: 페이지 주소에서 `source` 값을 꺼냅니다. 없으면 `youtube`로 둡니다.
- 폼 주소 뒤의 `?source=` 이름은 1교시 Form Trigger의 **Custom Field Name**(`source`)과 같아야 합니다. 그래야 n8n이 그 필드를 미리 채웁니다.

### 7-3. 실행하고 확인하기

1. 1교시 워크플로가 **Published** 상태인지 확인합니다. 폼 자동 입력은 **Production URL에서만** 됩니다.
2. 브라우저에서 `http://localhost:8080/?source=qr` 을 엽니다.

![소개 페이지](images/12-landing-page.png)

3. **출시 알림 신청하기**를 누르면 n8n 폼이 열리고, 유입 경로가 **qr**로 이미 선택되어 있습니다.

![유입 경로가 미리 선택된 폼](images/13-landing-form-prefilled.png)

4. 새 이메일(예: `jieun@example.invalid`)을 넣고 **Submit**을 누릅니다. **Data tables → signups**에 `source = qr`인 행이 추가되면 성공입니다.
5. `http://localhost:8080/?source=youtube` 로도 똑같이 해 봅니다.

> **2교시 리포트와 연결해 보기:** 소개 페이지로 QR 신청을 한 건 더 넣고 `2교시 채널별 리포트`를 다시 실행하면 QR이 3/10 = 30%로 바뀝니다. 같은 방문 수에서 신청이 늘면 신청률이 어떻게 바뀌는지 바로 볼 수 있습니다.

### 7-4. 막힐 때

| 증상 | 원인과 해결 |
|---|---|
| 8080 페이지가 안 열림 | `docker compose ps`로 `landing`이 실행 중인지, `site/index.html` 경로가 맞는지 확인합니다. |
| 폼은 열리는데 유입 경로가 비어 있음 | 1교시 워크플로를 Publish하지 않았거나, 폼의 Custom Field Name이 `source`가 아닙니다. Test URL(`/form-test/...`)에서는 자동 입력이 되지 않습니다. |
| 폼 주소가 404 | Form Trigger의 Form Path가 `launch-signup`인지 확인합니다. |
| 휴대폰으로 QR을 찍으면 안 열림 | `localhost`는 "그 기기 자신"을 뜻합니다. 이 실습은 같은 PC의 브라우저에서 확인합니다. |

---

## 8. 확장 실습 · 신청 확인 메일 자동 발송 (시간이 남으면)

마케팅 자동화에서 흔히 떠올리는 "신청하면 바로 메일이 오는" 단계입니다. 1교시 워크플로의 `Insert row` 뒤에 **Send Email** 노드 하나를 붙입니다. 중복 확인을 통과한 **처음 신청한 사람에게만** 메일이 가므로, 미나가 두 번 신청해도 메일은 한 번만 갑니다.

실제 메일을 보내지 않고 **Mailpit**이라는 가짜 메일 서버 컨테이너를 씁니다. 보낸 메일은 밖으로 나가지 않고 Mailpit의 받은편지함 화면에 쌓입니다. 메일 계정이나 인증이 필요 없고, `example.invalid` 같은 가짜 주소로도 확인할 수 있습니다.

**완성 화면**

![메일 발송까지 붙인 1교시 워크플로](images/14-lesson1-workflow-with-mail.png)

### 8-1. compose 파일의 Mailpit 서비스

저장소의 `docker-compose.yml`에 이미 `mailpit` 서비스가 들어 있습니다.

```yaml
  # 가짜 메일 서버 (8장 확장 실습)
  mailpit:
    image: axllent/mailpit
    container_name: mailpit
    restart: unless-stopped
    ports:
      - "8025:8025"   # 받은편지함 화면
```

브라우저에서 **http://localhost:8025** 를 열면 비어 있는 Mailpit 받은편지함이 보입니다.

> **포트가 하나만 열려 있는 이유:** Mailpit은 `8025`(받은편지함 화면)와 `1025`(메일을 받는 SMTP) 두 포트를 씁니다. 메일은 n8n 컨테이너가 보내는데, 같은 compose 파일의 컨테이너끼리는 **서비스 이름(`mailpit`)으로 서로 찾아갈 수 있습니다.** 그래서 `1025`는 내 PC에 열 필요가 없고, 화면용 `8025`만 엽니다.

### 8-2. SMTP 자격증명 만들기

1. 1교시 워크플로를 열고 `Insert row` 오른쪽 **+**를 누릅니다.
2. `send email`을 검색해 **Send Email** → **Send**를 고릅니다. 이름은 `신청 확인 메일`로 바꿉니다.
3. **Credential** 칸에서 **Create new credential**을 고르고 아래처럼 입력한 뒤 **Save**를 누릅니다.

| 항목 | 값 |
|---|---|
| User | 비워 둠 |
| Password | 비워 둠 |
| Host | `mailpit` |
| Port | `1025` |
| SSL/TLS | 끔 |

4. 위쪽에 **Connection tested successfully**가 보이면 성공입니다. 창 왼쪽 위 이름을 `Mailpit SMTP`로 바꿔 두면 알아보기 쉽습니다.

![Mailpit SMTP 자격증명](images/15-smtp-credential-mailpit.png)

> **Host에 `localhost`를 넣으면 안 됩니다.** n8n 컨테이너 안에서 `localhost`는 n8n 자기 자신입니다. Mailpit 컨테이너는 서비스 이름 `mailpit`으로 찾아갑니다.

### 8-3. Send Email 노드 설정

| 항목 | 값 |
|---|---|
| Credential | `Mailpit SMTP` |
| Operation | Send |
| From Email | `launch@example.invalid` |
| To Email | `{{ $json.email_key }}` |
| Subject | `출시 알림 신청이 완료되었습니다` |
| Email Format | Text |
| Text | 아래 내용 |

```
{{ $json.email_key }}님, 출시 알림 신청이 완료되었습니다.
유입 경로: {{ $json.source }}
출시되면 가장 먼저 알려 드리겠습니다.
```

마지막으로 **Options** → **Add option** → **Append n8n Attribution**을 추가하고 **끕니다.** 켜 두면 메일 끝에 "This email was sent automatically with n8n" 문구가 붙습니다.

![Send Email 설정](images/16-node-send-email.png)

- `Insert row`는 방금 저장한 행(`received_at`, `email_key`, `source` 등)을 그대로 다음 노드로 넘깁니다. 그래서 `{{ $json.email_key }}`로 받는 사람 주소를 쓸 수 있습니다.

### 8-4. 다시 Publish하고 확인하기

1. **Ctrl + S**로 저장하고 오른쪽 위 **Publish**를 **다시** 누릅니다. 수정한 내용은 다시 Publish해야 Production URL에 반영됩니다.
2. Production URL(또는 7장의 소개 페이지)에서 아래 순서대로 제출합니다.

| 순서 | 이메일 입력값 | 유입 경로 | 기대 결과 |
|---|---|---|---|
| 1 | `bora@example.invalid` | qr | signups에 1행 추가, **메일 1통** |
| 2 | `BORA@example.invalid` | qr | 행 추가 없음, **메일 없음** |

3. **http://localhost:8025** 받은편지함에 bora에게 보낸 메일이 **한 통만** 있으면 성공입니다.

![Mailpit 받은편지함](images/17-mailpit-inbox.png)

메일을 누르면 본문을 볼 수 있습니다.

![Mailpit 메일 본문](images/18-mailpit-message.png)

> 1교시 짝 검증에서 쓴 `mina@example.invalid`는 이미 표에 있어서 메일이 가지 않습니다. 새 이메일로 시험합니다.

### 8-5. 막힐 때

| 증상 | 원인과 해결 |
|---|---|
| `connect ECONNREFUSED 127.0.0.1:1025` | 자격증명 Host가 `localhost`입니다. `mailpit`으로 바꿉니다. |
| `getaddrinfo ENOTFOUND mailpit` | Mailpit이 실행 중이 아니거나 다른 compose 파일에 있습니다. `docker compose ps`로 확인하고, n8n과 같은 파일에 넣습니다. |
| 제출은 되는데 메일이 없음 | 노드를 붙인 뒤 다시 **Publish**하지 않았거나, 이미 신청한 이메일로 시험했습니다. Executions 탭에서 `신청 확인 메일` 노드까지 갔는지 확인합니다. |
| 메일 끝에 n8n 문구가 붙음 | Options의 **Append n8n Attribution**을 끕니다. |

> **실제 메일로 보내려면:** 같은 Send Email 노드의 자격증명만 실제 메일 서버로 바꾸면 됩니다. 예를 들어 Gmail은 2단계 인증을 켠 계정에서 만든 **앱 비밀번호**로 SMTP(`smtp.gmail.com`, 465, SSL/TLS 켬)를 쓸 수 있습니다. 실제 주소로 나가므로 실습에서는 Mailpit을 권합니다.

---

## 9. 완성본 가져오기 (막혔을 때 · 복습할 때)

수업 시간에는 문서를 보고 **직접 만들어 보는 것**이 목표입니다. 중간에 막혔거나, 수업이 끝난 뒤 다시 돌려 보고 싶을 때는 `solution` 폴더의 완성본을 가져와 자기 워크플로와 비교합니다.

| 파일 | 내용 | 해당 장 |
|---|---|---|
| `solution/01-lesson1-signup.json` | 출시 알림 신청 저장 (폼 → 정리 → 검증 → 중복 확인 → 저장) | 3장 |
| `solution/02-lesson2-seed-data.json` | 실습용 신청·방문 데이터 넣기 | 4-1 |
| `solution/03-lesson2-report.json` | 날짜·채널별 신청 수와 신청률 리포트 | 4-2 |
| `solution/04-lesson1-signup-with-mail.json` | 01에 신청 확인 메일 발송을 더한 판 | 8장 |

### 9-1. 가져오기 전에 준비할 것

- **Data tables 두 개**(`signups`, `visits`)가 2장대로 만들어져 있어야 합니다. 완성본은 표를 **이름으로** 찾으므로 철자가 같아야 합니다.
- **04번**을 쓰려면 8-2의 SMTP 자격증명(`Mailpit SMTP`)이 먼저 있어야 합니다. 이미 있으면 가져올 때 자동으로 연결되고, 없으면 `신청 확인 메일` 노드를 열어 Credential을 골라 줍니다.

### 9-2. 가져오는 방법

1. 왼쪽 위 **+**로 새 워크플로를 엽니다.
2. 워크플로 이름 옆 **⋯** 메뉴 → **Import** → **From file**을 누릅니다.
3. 저장소의 `solution` 폴더에서 JSON 파일을 고릅니다. 이름 앞에 `[완성본]`이 붙은 워크플로가 열립니다.
4. **Ctrl + S**(Mac은 **Cmd + S**)로 저장합니다.

### 9-3. 주의할 점

- **01과 04는 같은 폼 주소(`launch-signup`)를 씁니다.** 둘 중 **하나만** Publish할 수 있습니다. 내가 만든 1교시 워크플로가 Published 상태라면, 완성본을 Publish하기 전에 내 것을 먼저 Unpublish합니다.
- 02(실습 데이터)는 **한 번만** 실행합니다. 여러 번 실행해도 리포트의 신청 수는 그대로지만 표가 지저분해집니다.
- 03(리포트)의 결과는 표에 들어 있는 데이터에 따라 달라집니다. 1교시 짝 검증 + 02 실행 직후라면 YouTube 6% · QR 20%가 나옵니다. 7장·8장에서 신청을 더 넣었다면 그만큼 숫자가 바뀝니다.

---

## 10. 통합 테스트 · Playwright로 한 번에 확인하기

지금까지는 사람이 폼을 하나씩 제출하고, 표와 받은편지함을 눈으로 확인했습니다. 이번에는 이 확인을 **테스트 코드**로 만듭니다. Playwright가 브라우저를 대신 열어 소개 페이지와 폼을 눌러 보고, n8n API와 Mailpit API로 결과까지 확인합니다. 워크플로를 고친 뒤에도 명령 한 줄로 "여전히 잘 되는지"를 확인할 수 있습니다.

```
docker compose run --rm e2e
        │
        ▼
  [e2e 컨테이너: Playwright + 브라우저]
        ├─▶ 소개 페이지(landing)   : 버튼 주소에 ?source=qr 이 붙었나?
        ├─▶ 신청 폼(n8n)           : 유입 경로가 미리 골라졌나? → 제출
        ├─▶ n8n API               : signups 표에 몇 행이 생겼나?
        └─▶ Mailpit API           : 확인 메일이 몇 통 왔나?
```

### 10-1. 무엇을 테스트하나요

| 번호 | 테스트 | 확인하는 것 |
|---|---|---|
| 1 | 소개 페이지 버튼 | `?source=qr`로 들어오면 버튼 주소가 `/form/launch-signup?source=qr`로 바뀜 |
| 2 | 폼 미리 채움 | 폼 주소의 `?source=qr`로 유입 경로가 `qr`로 골라짐 |
| 3 | 처음 신청 | 공백·대문자를 섞어 제출해도 소문자 이메일로 **한 행** 저장, 메일 **한 통** |
| 4 | 재신청 | 대소문자만 다른 이메일로 다시 내면 행·메일이 **늘지 않고** 최초 유입(`qr`)이 남음 |
| 5 | 잘못된 이메일 | `not-an-email-...`은 **저장되지 않음** |

테스트는 실행할 때마다 `e2e-1767000000000@example.invalid`처럼 **새 이메일**을 만들어 씁니다. 그래서 수업 중에 넣은 데이터와 섞이지 않고, 여러 번 돌려도 됩니다.

> **2교시 리포트는 이 테스트에서 빠집니다.** 리포트는 Execute 버튼으로 실행하는 워크플로라서, 밖에서 자동으로 실행할 수 없습니다.

### 10-2. 앞 장을 건너뛰었다면: 이 순서대로 준비합니다

수업에 빠졌거나 10장부터 하려는 경우, 아래를 **위에서부터 차례로** 하면 테스트를 돌릴 수 있습니다. 이미 한 단계는 건너뜁니다.

| 순서 | 할 일 | 자세한 방법 | 다 됐는지 확인 |
|---|---|---|---|
| ① | 저장소 받고 `docker compose up -d` | 1-1 ~ 1-2 | `docker compose ps`에 n8n, landing, mailpit이 보임 |
| ② | n8n 오너 계정 만들기 | 1-3 | http://localhost:5678 에 로그인됨 |
| ③ | Data table `signups` 만들기 | 2장 (`visits`는 테스트에 필요 없음) | Data tables 탭에 `signups`가 있고 열이 `received_at`, `email_key`, `source` |
| ④ | SMTP 자격증명 `Mailpit SMTP` 만들기 | 8-2 | Connection tested successfully |
| ⑤ | 신청 워크플로 준비 | 직접 만들려면 3장 + 8-3, 빨리 하려면 9장대로 `solution/04-lesson1-signup-with-mail.json` 가져오기 | 노드 6개(마지막이 `신청 확인 메일`) |
| ⑥ | 신청 워크플로 **Publish** | 3-3 ⑤ | 오른쪽 위가 **Published**, http://localhost:8080/?source=qr 버튼을 누르면 폼이 열림 |
| ⑦ | n8n API 키 만들고 `.env`에 넣기 | 10-3 | 저장소 폴더에 `.env` 파일이 있음 |
| ⑧ | Playwright 이미지 미리 받기 | 10-4 | `docker images`에 `mcr.microsoft.com/playwright`가 보임 |

- **7장(소개 페이지)은 따로 할 일이 없습니다.** `docker-compose.yml`의 `landing` 서비스와 `site/index.html`이 저장소에 이미 들어 있어서 ①에서 함께 실행됩니다.
- **메일 부분을 빼고 싶다면** ④를 건너뛰고 ⑤에서 `solution/01-lesson1-signup.json`을 가져온 뒤, ⑦에서 `CHECK_MAIL=false`로 둡니다.
- 01과 04는 같은 폼 주소를 쓰므로 **하나만** Publish되어 있어야 합니다(9-3).

### 10-3. n8n API 키 만들기

테스트가 signups 표를 읽으려면 n8n API 키가 필요합니다.

1. n8n 왼쪽 아래 메뉴에서 **Settings** → **n8n API**를 엽니다.
2. **Create API key**를 누릅니다.
3. **Label**에 `e2e-test`를 적고, **Scopes**는 **Read only**를 고릅니다. 테스트는 표를 읽기만 하므로 이것으로 충분합니다. **Expiration**은 기본값(30 days)이면 수업 기간에 충분합니다.
4. **Save**를 누르면 키가 **한 번만** 보입니다. 바로 복사합니다.

![Create API Key 창](images/19-n8n-api-key.png)

5. 저장소 폴더(`docker-compose.yml`이 있는 곳)에서 `.env.example`을 복사해 `.env`를 만듭니다.

```bash
cp .env.example .env
```

Windows PowerShell이라면 다음 명령을 씁니다.

```powershell
Copy-Item .env.example .env
```

6. `.env`를 메모장이나 VS Code로 열어 키를 붙여 넣고 저장합니다.

```
N8N_API_KEY=여기에_복사한_키
CHECK_MAIL=true
```

- 8장(신청 확인 메일)을 하지 않았다면 `CHECK_MAIL=false`로 바꿉니다. 메일 확인만 건너뜁니다.
- `.env`는 `.gitignore`에 들어 있어서 GitHub에 올라가지 않습니다. **API 키는 비밀번호와 같으니** 다른 곳에 공유하지 마십시오.

### 10-4. Playwright 이미지 미리 받기

테스트는 `mcr.microsoft.com/playwright:v1.66.1-noble` 이미지 안에서 돌아갑니다. 브라우저(Chromium, Firefox, WebKit)가 모두 들어 있어서 **디스크에서 약 3.7GB**를 차지하고, 처음 받을 때는 인터넷 속도에 따라 **몇 분에서 10분 넘게** 걸립니다. 테스트를 돌리기 전에, 되도록 집이나 수업 전날 미리 받아 둡니다.

1. 저장소 폴더에서 다음 명령을 실행합니다.

```bash
docker compose --profile test pull e2e
```

- `e2e` 서비스는 `profiles: ["test"]`로 묶여 있어서 평소 `docker compose up -d`나 `docker compose pull`로는 받아지지 않습니다. 그래서 `--profile test`를 붙입니다.
- 마지막에 `Image mcr.microsoft.com/playwright:v1.66.1-noble Pulled`가 보이면 다 받은 것입니다.

2. 받았는지 확인합니다.

```bash
docker images mcr.microsoft.com/playwright
```

다음처럼 한 줄이 보이면 됩니다(IMAGE ID와 날짜는 다를 수 있습니다).

```
REPOSITORY                     TAG             IMAGE ID       CREATED       SIZE
mcr.microsoft.com/playwright   v1.66.1-noble   …              …             3.65GB
```

3. 디스크가 부족하다는 오류가 나면 Docker Desktop의 **Settings → Resources**에서 디스크 한도를 늘리거나, 안 쓰는 이미지를 `docker image prune`으로 정리한 뒤 다시 받습니다.

> 이미지를 미리 받지 않아도 10-5의 명령이 처음 실행될 때 자동으로 받습니다. 다만 그때는 테스트가 시작되기까지 오래 걸립니다.

### 10-5. 실행하기

```bash
docker compose run --rm e2e
```

이 명령 하나가 다음을 순서대로 합니다.

1. n8n, landing, mailpit이 꺼져 있으면 먼저 켭니다(`depends_on`).
2. e2e 컨테이너 안에서 `npm install`로 `@playwright/test` 패키지를 **인터넷에서** 받습니다. 받은 패키지는 `tests/node_modules` 폴더에 남아서, 두 번째부터는 금방 끝납니다(`up to date`). 그래서 **처음 실행할 때는 인터넷 연결이 필요합니다.**
3. `npx playwright test`로 테스트 5개를 하나씩 돌립니다.
4. 끝나면 컨테이너를 지웁니다(`--rm`). n8n의 데이터는 그대로 남습니다.

- 컨테이너 안에서는 `localhost` 대신 서비스 이름(`n8n`, `landing`, `mailpit`)으로 접속합니다. 주소는 `docker-compose.yml`의 `environment`에 들어 있습니다.

모두 통과하면 다음처럼 나옵니다.

```
added 3 packages in 2s
Running 5 tests using 1 worker

  ✓  1 … 1. 소개 페이지 버튼이 유입 경로를 폼 주소에 넘긴다
  ✓  2 … 2. 폼 주소의 ?source=qr 이 유입 경로를 미리 고른다
  ✓  3 … 3. 처음 신청하면 정리된 이메일로 한 행 저장된다
  ✓  4 … 4. 대소문자만 다른 재신청은 저장되지 않는다
  ✓  5 … 5. 잘못된 이메일은 저장되지 않는다

  5 passed (8.1s)
```

### 10-6. 일부러 실패시켜 보기

테스트가 정말 문제를 잡는지 확인해 봅니다.

1. 신청 워크플로 오른쪽 위 **Published** 옆 메뉴에서 워크플로를 **Unpublish**합니다.
2. `docker compose run --rm e2e`를 다시 실행합니다.
3. 폼 주소가 꺼졌으므로 **2번 테스트가 실패**하고, 뒤의 테스트는 실행되지 않습니다. 실패한 순간의 화면은 `tests/test-results` 폴더에 그림으로 남습니다.
4. 다시 **Publish**하고 실행하면 모두 통과합니다.

다른 실험도 해 볼 수 있습니다. `기존 신청이 없으면` 노드를 잠깐 지우고 Publish하면 **4번 테스트**가, Edit Fields의 `toLowerCase()`를 빼면 **3번 테스트**가 실패합니다. 실험 뒤에는 원래대로 돌려 놓습니다.

### 10-7. 테스트 코드 살펴보기

테스트는 `tests/signup.spec.js` 한 파일입니다. 핵심은 세 가지 도우미 함수입니다.

| 함수 | 하는 일 |
|---|---|
| `submitForm(page, 이메일, 유입경로)` | 브라우저로 폼을 열어 이메일을 넣고 **Submit**을 누름 |
| `findRows(request, 이메일)` | n8n API(`/api/v1/data-tables/.../rows`)로 signups 표에서 그 이메일 행을 찾음 |
| `countMails(request, 이메일)` | Mailpit API(`/api/v1/search`)로 그 주소에 온 메일 수를 셈 |

```javascript
test('4. 대소문자만 다른 재신청은 저장되지 않는다', async ({ page, request }) => {
  await submitForm(page, email.toUpperCase(), 'youtube');
  await page.waitForTimeout(3_000); // 워크플로가 끝날 시간을 줍니다

  const rows = await findRows(request, email);
  expect(rows).toHaveLength(1);
  expect(rows[0].source).toBe('qr'); // 최초 유입이 그대로 남아야 합니다
});
```

- 폼은 제출 즉시 "Form Submitted"를 보여 주고, 워크플로는 그 뒤에 돌아갑니다. 그래서 "생겨야 하는 것"은 `expect.poll`로 몇 초 동안 다시 확인하고, "생기면 안 되는 것"은 3초 기다린 뒤 확인합니다.
- `workers: 1`로 테스트를 하나씩 순서대로 돌립니다. 3-4에서 본 것처럼, 같은 이메일을 동시에 보내면 중복 확인이 깨질 수 있기 때문입니다.

### 10-8. 막힐 때

| 증상 | 원인과 해결 |
|---|---|
| `N8N_API_KEY가 비어 있습니다` | `.env` 파일이 없거나 키가 비어 있습니다. 10-3을 다시 합니다. `.env`는 `docker-compose.yml`과 같은 폴더에 있어야 하고, 이름이 `.env.txt`가 되지 않았는지도 확인합니다. |
| `n8n API 응답 코드가 401입니다` | 키가 틀렸거나 만료됐습니다. 새로 만들어 `.env`를 고칩니다. |
| `signups 표가 없습니다` | 2장의 Data tables를 만들지 않았거나 이름이 다릅니다. |
| 2번 테스트 실패 | 신청 워크플로가 Published가 아닙니다. 또는 Form Path가 `launch-signup`이 아닙니다. |
| 3번 테스트에서 `Expected: 1, Received: 0` | 행이 안 생겼다면 Insert row 설정을, 메일이 안 왔다면 메일 노드가 없는 판이 Published인지 확인합니다. 메일을 안 쓸 거면 `CHECK_MAIL=false`로 둡니다. Executions 탭에서 어느 노드에서 멈췄는지 보면 빠릅니다. |
| `npm install`에서 오류 | 인터넷 연결을 확인합니다. 회사·학교 네트워크에서 막힌다면 다른 네트워크에서 한 번만 실행하면 됩니다(그 뒤로는 `tests/node_modules`를 씁니다). |
| `no such service: e2e` | `docker-compose.yml`이 저장소 최신본인지 확인합니다. 이미지만 받을 때는 `--profile test`를 붙입니다(10-4). |
| 이미지 받기가 매우 느림 | 이미지가 큽니다(약 3.7GB). 10-4대로 미리 받아 둡니다. |

> **Docker 없이 내 PC에서 돌리려면:** Node.js가 설치되어 있다면 `cd tests` → `npm install` → `npx playwright install chromium` → `N8N_API_KEY=키 npx playwright test` 순서로도 실행됩니다. 이때는 주소가 기본값(`localhost`)으로 잡힙니다.

---

## 부록. 구글 시트로 바꾸기

기본 실습은 Data tables로 충분합니다. "실무에서는 구글 시트에 쌓는다"를 보여 주고 싶을 때 이 부록을 씁니다.

> ⚠️ **로컬 Docker n8n에서 구글 인증은 시간이 오래 걸립니다.** Google Cloud 프로젝트, API 켜기, 동의 화면, OAuth 클라이언트까지 만들어야 하고, 테스트 모드에서는 **7일마다 다시 로그인**해야 합니다. 수업 시간에 학생 전원이 하기보다는 **강사 시연용**이나 **과제**로 권합니다.
> **막히면 대안:** ① 본문처럼 Data tables로 진행합니다. ② 강사가 미리 연결한 시트로 시연합니다. ③ 아래 A-3의 서비스 계정 방식을 씁니다(리디렉션 설정이 없어 덜 막힙니다).

### A-1. 시트 준비

새 구글 시트를 만들고 탭 두 개를 둡니다.

- `signups` 탭 1행: `received_at | email_key | source`
- `Visits` 탭 1행: `date_kst | source | visits`

### A-2. OAuth로 연결하기 (공식 방식)

1. [Google Cloud Console](https://console.cloud.google.com)에서 **새 프로젝트**를 만들고 위쪽에서 선택되어 있는지 확인합니다.
2. **APIs & Services → Library**에서 **Google Sheets API**와 **Google Drive API**를 둘 다 **사용 설정**합니다. Sheets 노드는 Drive API도 씁니다.
3. **APIs & Services → OAuth consent screen**: 대상(Audience)을 **External**로 하고, **Test users**에 본인 구글 계정을 추가합니다. 테스트 모드에서는 여기 추가한 계정만 로그인할 수 있습니다.
4. n8n에서 **Create credential**(또는 노드에서 **Create new credential**) → **Google Sheets OAuth2 API**를 고르면 **OAuth Redirect URL**이 보입니다. 로컬이면 다음과 같은 모양입니다.

```
http://localhost:5678/rest/oauth2-credential/callback
```

5. 다시 Google Cloud Console의 **Credentials → + Create credentials → OAuth client ID**에서 유형 **Web application**을 고르고, **Authorized redirect URIs**에 위 주소를 붙여 넣습니다.
6. 만들어진 **Client ID**와 **Client Secret**을 n8n 자격증명 창에 붙여 넣고 **Sign in with Google**을 눌러 로그인·허용한 뒤 저장합니다.

**자주 막히는 곳**

- `redirect_uri_mismatch`: Google에 넣은 주소와 n8n의 OAuth Redirect URL이 한 글자라도 다르면 납니다(포트, `http`, 끝의 `/`를 확인합니다).
- `access_denied` / 앱이 확인되지 않음: Test users에 그 계정을 넣었는지 확인합니다.
- 일주일 뒤 갑자기 실패: 테스트 모드 토큰 만료입니다. 자격증명 창에서 다시 로그인합니다.

### A-3. 대안: 서비스 계정으로 연결하기

로그인 창과 리디렉션 주소가 필요 없어서 로컬 Docker에서 덜 막힙니다.

1. A-2의 1~2단계(프로젝트, API 두 개)는 같습니다.
2. **IAM & Admin → Service Accounts → Create service account**로 계정을 만들고, **Keys → Add key → Create new key → JSON**으로 키 파일을 받습니다.
3. 구글 시트의 **공유** 버튼에서 서비스 계정 이메일(`...@...iam.gserviceaccount.com`)을 **편집자**로 추가합니다. 이것을 빠뜨리면 시트를 찾지 못합니다.
4. n8n Google Sheets 노드에서 **Authentication**을 **Service Account**로 바꾸고, 새 자격증명에 서비스 계정 이메일과 JSON 키의 `private_key` 값을 넣습니다.

> 키 파일은 비밀번호와 같습니다. 깃허브나 단톡방에 올리지 마십시오.

### A-4. 노드를 시트용으로 바꾸기

| 본문(Data tables) | 구글 시트 버전 |
|---|---|
| `기존 신청이 없으면` (If Row Does Not Exist) | **Google Sheets → Get Row(s)** (Filters: Column `email_key`, Value `{{ $json.email_key }}`) + 노드 **Settings → Always Output Data 켬** + **If** (`{{ $json.email_key }}` **is empty** → true일 때만 다음으로) |
| `Insert row` | **Google Sheets → Append Row** (Mapping Column Mode: Map Automatically) |
| `신청 행 읽기` / `방문 행 읽기` | **Google Sheets → Get Row(s)** 두 개(두 번째는 Settings → Execute Once) |
| Code 노드 | 그대로 씁니다. 시트는 숫자를 문자로 줄 수 있어서 코드에서 `Number(v.visits)`로 바꾸고 있습니다. |

- **Always Output Data가 필요한 이유:** 시트에서 아무 행도 찾지 못하면 Get Row(s)가 항목 0개를 내보내 뒤의 IF가 실행되지 않습니다. 켜 두면 빈 항목 하나를 내보내서 IF가 "기존 신청 없음"으로 판단할 수 있습니다.
- IF 조건은 **"찾은 행에 진짜 `email_key`가 있느냐"**로 분기합니다. 빈 항목이면 is empty가 참이 되어 저장으로 갑니다.
- 시트용 Get Row(s)의 Filters는 정확히 같은 값을 찾습니다. 그래서 Edit Fields에서 먼저 소문자·공백 정리를 해야 합니다.

---

## 참고한 공식 문서

- [Docker로 설치하기](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker) · [Docker Compose로 설치하기](https://docs.n8n.io/deploy/host-n8n/install-options/install-using-docker-compose)
- [n8n Form Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/)
- [Data tables](https://docs.n8n.io/build/work-with-data/data-tables/) · [Data table 노드 행 작업](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.datatable/rows)
- [Google OAuth 자격증명](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/) · [Google Sheets 노드](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.googlesheets/sheet-operations/)
