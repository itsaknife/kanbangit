# KanbanGit Frontend — hướng dẫn cho coding agent

## Mục tiêu đồ án

KanbanGit là ứng dụng web quản lý công việc cho nhóm phát triển phần mềm. Người dùng làm việc trên **Project** nội bộ của KanbanGit hoặc kết nối một GitHub repository cá nhân. Sản phẩm hỗ trợ Kanban, Issue, nhóm, thành viên, thời gian, cộng tác realtime, báo cáo và AI có phạm vi theo Project. GitHub là một provider tích hợp; không gọi mọi Project là Repository. Pull Request, review code và merge branch nằm ngoài phạm vi trừ khi được yêu cầu.

## Tài liệu chuẩn và trạng thái

- Đọc toàn bộ [`../KanbanGit-Implementation-Spec-v1.4.md`](../KanbanGit-Implementation-Spec-v1.4.md) và [`../docs/m1/milestone-v1.4.md`](../docs/m1/milestone-v1.4.md) trước khi làm thay đổi nghiệp vụ.
- Spec v1.4 là nguồn chi tiết về nghiệp vụ/API/quyền/schema; milestone và implementation report ghi phạm vi, quyết định đã bổ sung, kiểm chứng và việc còn mở. Yêu cầu mới nhất của người dùng được ưu tiên; sau đó kiểm tra code thực tế. Không coi checkbox cũ là bằng chứng tính năng đã được nghiệm thu.
- M0–M8 được ghi nhận đã triển khai ở các mức khác nhau; M9 còn phần tích hợp/nghiệm thu. AI Assistant là phần mở rộng M11–M13: có triển khai, nhưng còn hardening/nghiệm thu theo spec. Kiểm tra trạng thái mới nhất trong report liên quan trước khi khẳng định hoàn tất.
- Không tự triển khai milestone kế tiếp, migration hoặc deploy nếu chưa được yêu cầu.

## Stack và cấu trúc hiện tại

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4; Zustand 5, Axios, Socket.IO client, dnd-kit, Recharts, Lucide React và các primitive shadcn/Radix hiện có. Xác minh `package.json` trước khi thêm thư viện.
- Source ở `src/`: `app/`, `components/`, `config/`, `constants/`, `hooks/`, `lang/`, `providers/`, `services/`, `stores/`, `types/`, `utils/`.
- Route/page chủ yếu compose module component; module UI ở `components/<module>/`, primitive dùng chung ở `components/ui/`. Không dựng kiến trúc song song hoặc chuyển file hàng loạt nếu không cần.
- Luồng API bắt buộc: **UI → Zustand action → module service → `src/services/http.ts` → BE**. Không gọi `fetch`, Axios hay endpoint trực tiếp trong component/page. Dùng chung HTTP client, auth/error handling và socket; kiểm tra contract BE trước khi đổi request/response/event.
- Dùng Server Component mặc định; thêm `"use client"` khi cần state, event, browser API hoặc thư viện client. Giữ type chặt, tránh `any`, ép kiểu che lỗi và logic nghiệp vụ trong component.

## Quy tắc nghiệp vụ không được làm lệch

- KanbanGit có hai provider: Project `KANBANGIT` và `GITHUB`. Chỉ Project `GITHUB` có outbound sync, GitHub API và webhook. Project nội bộ không được phát sinh GitHub ID/job/webhook. Tên/route legacy `repositories` có thể còn để tương thích; không đổi API/route đại trà.
- Issue có mã nội bộ ổn định; GitHub issue number có thể vắng mặt. Có 9 trạng thái theo spec, không rút gọn về ba trạng thái cũ. Priority có `low`, `normal`, `high`, `immediate`, `urgent`; mặc định `normal`, board/list mặc định sắp theo priority. Hiển thị priority dạng text, không thêm icon trang trí. Tracker độc lập với GitHub Label; Label hiện được để trống/chưa sử dụng.
- Issue hỗ trợ sub-issue tối đa 3 cấp, estimate theo bước 0,5 giờ, worklog, bình luận và file đính kèm. Thời gian hiển thị theo `Asia/Ho_Chi_Minh`/UTC+7; ngày UI `DD/MM/YY`, API dùng ISO date. Bình luận và nội dung Assistant không đồng bộ GitHub.
- Quyền chỉ có Owner/Member. Cả hai có thể thao tác Issue theo spec; Owner luôn xóa được, Member chỉ xóa khi Owner cấp `canDeleteIssues` cho chính Member trong Project. Quyền phải được kiểm tra ở BE; ẩn nút trên FE chỉ là UX, không phải bảo vệ.
- Member xem được tiến độ tổng hợp Project và số liệu cá nhân theo phạm vi spec; không được xem workload/worklog/tracker analytics dành riêng Owner. Project Settings hiển thị cho Member nhưng chỉ cho thao tác cài đặt cá nhân được cấp, như notification preference và Assistant history; không hiện control quản trị Owner-only.
- GitHub Sync dùng hàng đợi/outbox bất đồng bộ. `githubSyncEnabled` mặc định bật cho GitHub Project. Tắt chỉ dừng outbound sync, giữ thay đổi trong hàng đợi; webhook chiều vào tiếp tục bình thường. Không tự sync danh sách GitHub member khi mở Team; thao tác sync rõ ràng của người dùng mới cập nhật.
- Notification preference, retention và inbox thuộc từng User + Project; notification trong UI chỉ là của Project đang mở. Workspace hiển thị badge unread theo Project. Email notification mặc định tắt cho mọi category; in-app bật. Assignment/status chỉ gửi assignee (không tự gửi cho người thao tác); mention gửi người được nhắc. Deadline của Issue unassigned gần hạn/đến hạn gửi các thành viên active của Project; quá hạn chỉ gửi assignee. Xóa notification không xóa receipt/ledger chống gửi trùng.
- OAuth Google/GitHub ánh xạ vào User/AuthIdentity; không tự gộp hoặc liên kết tài khoản chỉ vì email trùng. Tên mặc định lấy tên provider nếu có, sau đó mới fallback username; display name/avatar tùy chỉnh trong KanbanGit không sửa hồ sơ provider.
- Attachment production dùng Supabase Storage private; metadata nằm trong PostgreSQL. Local có thể dùng filesystem theo cấu hình. Avatar là luồng riêng. Không giả định file local đã có trên production; khi di chuyển phải dùng công cụ/backup đã được duyệt.

## AI — ranh giới và dữ liệu

- Các module gồm Progress Summary, Duplicate Issue Detection và AI Assistant. Mỗi setting theo Project độc lập. `AI_ALLOW_NON_PUBLIC_PROJECTS` là policy cho phép gửi dữ liệu tới provider, không tự bật tính năng AI.
- Summary chỉ dùng dữ liệu BE/DB đã tổng hợp và không bịa lịch sử trạng thái/assignee/milestone thiếu. Duplicate detection gợi ý ứng viên, không quyết định chắc chắn và không được chặn tạo Issue khi AI lỗi.
- Assistant là Gemini function calling tới tool allowlist nội bộ, không phải agent tự do. Backend định tuyến/kiểm tra yêu cầu, quyền, schema, scope Project, preview/confirm và thực thi qua service hiện có. Không đưa secret/provider key cho model hoặc browser; không thêm tool ngoài spec.
- Assistant conversation lưu PostgreSQL riêng User + Project, không localStorage; retention cá nhân 7/14/30 ngày, mặc định 30. Chỉ lưu turn thành công; turn lỗi/hủy không ghi lịch sử. Xóa hội thoại làm sạch nội dung/payload/result Action, giữ receipt metadata tối thiểu chống replay; không rollback Issue đã xác nhận. Assistant bật/tắt riêng theo Project; Member dùng được nếu bật và chỉ quản lý lịch sử của mình.
- Nội dung AI không tin cậy: render an toàn, không inject HTML; lỗi/quota/region của Gemini không được làm hỏng CRUD nghiệp vụ.

## UI, ngôn ngữ và accessibility

- Trước lần đầu áp dụng, đọc skill [`./.agents/skills/frontend-engineering/SKILL.md`](./.agents/skills/frontend-engineering/SKILL.md). Đây là hướng dẫn bắt buộc cho UI: shadcn/ui-first, giữ dnd-kit, dùng cảm hứng Supabase/Vercel (không sao chép pixel), bố cục gọn, ít khung lồng nhau, toolbar/popover cân đối, VI/ENG và dark/light nhất quán.
- i18n đặt tại `src/lang/<module>/{vi,en}.json`; thêm/sửa key cho cả hai ngôn ngữ và dùng đúng module namespace. Không hard-code text UI; rà lại label, empty/error/loading, tooltip, modal và thông báo.
- Dùng primitive hiện có trước khi tạo mới. Bảo đảm keyboard/focus/ARIA, responsive và reduced motion. Màu không phải tín hiệu duy nhất; thao tác nguy hiểm dùng style danger và xác nhận phù hợp.
- Không thay đổi business behavior trong task thuần UI nếu không cần. Khi UX đòi thay đổi nghiệp vụ/API, giải thích dependency và cập nhật spec/milestone đúng mục nếu được yêu cầu.

## Quy trình thực hiện

1. Đọc chỉ dẫn repo, spec/milestone liên quan, implementation report và source hiện tại; tìm service/store/type/component đã có trước khi tạo mới.
2. Nêu ngắn gọn kế hoạch trước khi sửa khi task yêu cầu hoặc có nhiều module. Chốt phạm vi; chỉ làm milestone/tính năng được giao.
3. Kiểm tra tương thích FE–BE, quyền, realtime, provider, i18n, light/dark và dữ liệu cũ. Không đoán endpoint/DTO.
4. Thêm/cập nhật test khi có harness và thay đổi hành vi cần bảo vệ. Không chạy test/build/lint nếu người dùng không yêu cầu kiểm chứng; nếu chạy thì báo đúng kết quả.
5. Không commit secret, token, `.env` hoặc dữ liệu người dùng. Không xóa/sửa thay đổi chưa liên quan.
6. Báo cáo file thay đổi, hành vi, contract/schema/migration nếu có, kiểm chứng đã chạy và phần còn thiếu. Không tự chạy migration/deploy.

## Lệnh dự án

Chạy từ `kanbangit-fe/`; xác minh scripts tại `package.json` trước khi dùng:

```bash
npm run dev
npm run lint
npm run typecheck
npm run format:check
npm run build
```

Hiện package không khai báo script `test`; không tuyên bố test đã chạy nếu không có harness/lệnh thực tế.
