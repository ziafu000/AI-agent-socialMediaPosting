# Hướng dẫn bàn giao và setup AI Social SaaS từ đầu

> Tài liệu từng bước dành cho team ít kinh nghiệm kỹ thuật.
>
> **Tên repository:** `AI-agent-socialMediaPosting`
>
> **Trạng thái thật tại thời điểm bàn giao:** local MVP chạy bằng Next.js + n8n + MySQL. Hệ thống **chưa production-ready** và chưa được phép mở công khai cho người dùng thật.

---

## 1. Đọc phần này trước khi làm bất kỳ điều gì

### Hệ thống hiện có gì?

Kiến trúc local hiện tại:

```text
Trình duyệt
  ↓
Next.js frontend — http://localhost:3000
  ↓ gọi trực tiếp webhook
n8n — http://localhost:5678
  ↓
MySQL 8.4 — localhost:3306
```

Các chức năng MVP hiện có:

- quản lý customer;
- quản lý brand profile;
- tạo và chỉnh sửa post draft;
- tạo content ideas/caption/rewrite bằng AI qua 9router;
- mô phỏng schedule;
- approval workflow;
- dashboard summary;
- workflow logs;
- 18 n8n workflows.

### Những gì chưa được làm

Ở commit bàn giao hiện tại:

- chưa có đăng ký/đăng nhập;
- chưa tích hợp Clerk trong source thật;
- database chưa có `user_id` để tách dữ liệu từng người dùng;
- n8n workflows chưa tenant-isolated;
- frontend gọi trực tiếp URL webhook n8n;
- webhook chưa có cơ chế xác thực nội bộ an toàn;
- chưa có Redis/rate limiting/monitoring production;
- chưa có CI/CD production hoàn chỉnh;
- chưa đăng bài thật lên mạng xã hội;
- production deployment mới chỉ là kế hoạch trong docs, chưa phải trạng thái đã triển khai.

> **Kết luận:** có thể dùng để demo nội bộ trên máy local. Không public website/n8n ra Internet và không nhập dữ liệu khách hàng thật cho đến khi hoàn tất phần bảo mật ở mục 14.

### Những điều tuyệt đối không làm

- Không commit hoặc gửi file `.env`, `.env.local`, credential export hay database backup lên GitHub/chat.
- Không public port MySQL `3306` ra Internet.
- Không public n8n hiện tại mà chưa có authentication và webhook protection.
- Không dùng password mẫu như `admin123`, `rootpassword` hoặc `changeme`.
- Không đổi `N8N_ENCRYPTION_KEY` sau khi đã lưu credentials trong n8n.
- Không chạy `docker compose down -v` nếu chưa có backup và chưa được người phụ trách phê duyệt; `-v` xóa toàn bộ MySQL/n8n local data.
- Không đưa API key vào biến bắt đầu bằng `NEXT_PUBLIC_`; mọi biến dạng đó sẽ xuất hiện trong browser bundle.
- Không tin tuyệt đối các tuyên bố “free tier” trong docs cũ. Giá và giới hạn Railway/Fly.io/Vercel/n8n thay đổi theo thời gian.

---

## 2. Team cần quản lý các tài khoản nào?

Tối thiểu:

- [ ] GitHub: <https://github.com/>
- [ ] Docker Desktop: <https://www.docker.com/products/docker-desktop/>
- [ ] Một AI provider tương thích OpenAI hoặc tài khoản 9router nếu muốn chạy AI workflows.

Chỉ cần khi chuẩn bị production sau này:

- [ ] Vercel cho frontend: <https://vercel.com/>
- [ ] Dịch vụ MySQL managed, ví dụ Railway.
- [ ] n8n Cloud hoặc một nơi host n8n có persistent storage.
- [ ] Dịch vụ authentication, dự kiến hiện tại là Clerk.
- [ ] Monitoring/error tracking.

Quy tắc tài khoản:

- bật 2FA;
- có ít nhất hai admin thuộc team;
- secret lưu trong password manager của team;
- không dùng tài khoản cá nhân của một người làm owner duy nhất.

---

## 3. Cài công cụ trên Windows

Tài liệu này ưu tiên Windows 10/11.

### 3.1 Cài Git

Tải tại:

<https://git-scm.com/download/win>

Giữ phần lớn lựa chọn mặc định của installer.

### 3.2 Cài Node.js 22 LTS

Repository có `.nvmrc` bằng `22`. Tải Node.js 22 LTS tại:

<https://nodejs.org/>

Sau khi cài, đóng và mở lại PowerShell rồi chạy:

```powershell
node --version
npm --version
```

`node --version` phải bắt đầu bằng `v22`.

### 3.3 Cài Visual Studio Code

<https://code.visualstudio.com/>

### 3.4 Cài Docker Desktop

<https://www.docker.com/products/docker-desktop/>

Trong Docker Desktop:

1. Mở **Settings**.
2. Bật **Use the WSL 2 based engine** nếu Windows hỗ trợ.
3. Bấm **Apply & Restart**.
4. Chờ biểu tượng Docker báo engine đang chạy.

Kiểm tra trong PowerShell:

```powershell
docker --version
docker compose version
```

Nếu báo không nhận diện lệnh, restart Windows rồi thử lại.

---

## 4. Mở code bàn giao

### Nếu nhận bằng ZIP

1. Quét ZIP bằng Microsoft Defender.
2. Right-click → **Extract All**.
3. Giải nén vào đường dẫn đơn giản, ví dụ:

```text
C:\Projects\AI-agent-socialMediaPosting
```

4. Không chạy trực tiếp trong ZIP.
5. Mở VS Code → **File → Open Folder** → chọn thư mục vừa giải nén.

### Nếu clone từ GitHub

```powershell
cd C:\Projects
git clone URL_REPOSITORY
cd AI-agent-socialMediaPosting
```

### Kiểm tra đúng thư mục

Trong PowerShell:

```powershell
Get-ChildItem
```

Phải thấy tối thiểu:

```text
apps
docker
docs
n8n
docker-compose.yml
package.json
TEAM_HANDOVER_SETUP_GUIDE.md
```

---

## 5. Tạo secret local an toàn

Repository bàn giao **không chứa secret thật**. Team phải tự tạo file `.env`.

### 5.1 Tạo file `.env` ở root

File phải nằm cùng cấp với `docker-compose.yml`:

```text
AI-agent-socialMediaPosting\.env
```

Trong VS Code:

1. Right-click thư mục gốc.
2. Chọn **New File**.
3. Đặt tên chính xác `.env`.
4. Dán mẫu dưới đây.

```env
# MySQL local
MYSQL_ROOT_PASSWORD=THAY_BANG_PASSWORD_ROOT_RAT_MANH
MYSQL_DATABASE=ai_social_saas
MYSQL_USER=ai_social_user
MYSQL_PASSWORD=THAY_BANG_PASSWORD_APP_RAT_MANH
MYSQL_PORT=3306

# n8n local
N8N_PORT=5678
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=THAY_BANG_PASSWORD_N8N_RAT_MANH
N8N_ENCRYPTION_KEY=THAY_BANG_CHUOI_NGAU_NHIEN_TOI_THIEU_32_KY_TU

# AI provider — để trống nếu chỉ test chức năng không dùng AI
NINEROUTER_API_KEY=
NINEROUTER_API_URL=
NINEROUTER_API_MODEL=
```

### 5.2 Tạo password

Dùng password manager để tạo:

- mỗi password dài ít nhất 20 ký tự;
- `N8N_ENCRYPTION_KEY` dài ít nhất 32 ký tự;
- mỗi mục dùng một giá trị khác nhau;
- tránh dấu cách và dấu `#` trong file `.env` để team dễ thao tác.

Lưu bốn giá trị sau trong password manager:

```text
MYSQL_ROOT_PASSWORD
MYSQL_PASSWORD
N8N_BASIC_AUTH_PASSWORD
N8N_ENCRYPTION_KEY
```

> `N8N_ENCRYPTION_KEY` cực kỳ quan trọng. Nếu mất hoặc thay đổi key, n8n có thể không đọc được credentials đã lưu.

### 5.3 Cấu hình AI — tuỳ chọn

Ba AI workflow cần:

```text
NINEROUTER_API_KEY
NINEROUTER_API_URL
NINEROUTER_API_MODEL
```

Nếu team có 9router chạy trên cùng máy Windows nhưng n8n chạy trong Docker, URL phải dùng:

```text
http://host.docker.internal:PORT/v1/chat/completions
```

Không dùng `localhost` trong URL này vì `localhost` bên trong container là chính container n8n.

Nếu chưa có AI provider:

- để trống ba biến trên;
- các màn hình customer/brand/post cơ bản vẫn có thể test;
- Generate Content Ideas, Generate Caption và Rewrite Caption sẽ lỗi cho đến khi provider được cấu hình;
- các stub node trong workflow hiện không nối vào flow chính, nên không có fallback tự động.

### 5.4 Kiểm tra `.env` không bị Git theo dõi

Nếu bản bàn giao có Git metadata, chạy:

```powershell
git status
```

`.env` không được xuất hiện trong danh sách chuẩn bị commit. `.gitignore` của repository đã loại file này.

---

## 6. Khởi động MySQL và n8n từ đầu

Mở PowerShell tại thư mục chứa `docker-compose.yml`.

### 6.1 Start Docker stack

```powershell
docker compose up -d
```

Lần đầu Docker phải download MySQL 8.4 và n8n 2.19.5 nên có thể mất vài phút.

### 6.2 Kiểm tra container

```powershell
docker compose ps
```

Phải thấy hai service:

```text
mysql
n8n
```

Container name tương ứng:

```text
ai_social_mysql
ai_social_n8n
```

> Một số docs cũ nhắc tới Adminer ở port 8080, nhưng `docker-compose.yml` bàn giao hiện tại **không có service Adminer**. Không chờ container `ai_social_adminer` xuất hiện.

### 6.3 Xem log nếu container chưa chạy

MySQL:

```powershell
docker logs ai_social_mysql --tail 100
```

n8n:

```powershell
docker logs ai_social_n8n --tail 100
```

Lỗi thường gặp:

- port `3306` đã bị MySQL khác sử dụng;
- port `5678` đã bị app khác sử dụng;
- Docker Desktop chưa chạy;
- `.env` thiếu biến hoặc có khoảng trắng sai.

Nếu port bị chiếm, dừng chương trình đang dùng port hoặc đổi `MYSQL_PORT`/`N8N_PORT` trong `.env`. Nếu đổi `N8N_PORT`, phải đổi URL frontend ở mục 9.

---

## 7. Database được tạo như thế nào?

Trong lần khởi động đầu tiên với volume trống, MySQL tự chạy:

```text
docker/mysql/init/001_init.sql
```

Script tạo database đã khai báo trong `.env` và bốn bảng:

1. `customers`
2. `brand_profiles`
3. `posts`
4. `workflow_logs`

### 7.1 Kiểm tra database bằng terminal

Chạy:

```powershell
docker exec -it ai_social_mysql mysql -u ai_social_user -p ai_social_saas
```

Khi hỏi password, nhập giá trị `MYSQL_PASSWORD` trong password manager. Màn hình không hiện dấu `*` khi gõ; đó là bình thường.

Trong cửa sổ MySQL, chạy:

```sql
SHOW TABLES;
```

Phải thấy:

```text
brand_profiles
customers
posts
workflow_logs
```

Tiếp tục:

```sql
DESCRIBE customers;
DESCRIBE brand_profiles;
DESCRIBE posts;
DESCRIBE workflow_logs;
```

Thoát:

```sql
exit;
```

### 7.2 Vì sao sửa SQL rồi restart không cập nhật database?

Folder `docker/mysql/init` chỉ tự chạy khi MySQL volume hoàn toàn mới. Nếu volume đã có dữ liệu, restart container không chạy lại `001_init.sql`.

Không dùng `docker compose down -v` để ép chạy lại trên môi trường có dữ liệu. Với database đang dùng, thay đổi schema phải được viết thành migration riêng và có backup.

---

## 8. Setup n8n từ đầu

### 8.1 Mở n8n

Mở Chrome:

<http://localhost:5678>

Nếu n8n yêu cầu tạo Owner account:

1. dùng email thuộc team;
2. tạo password mạnh;
3. lưu trong password manager;
4. không dùng chung password MySQL.

Các biến `N8N_BASIC_AUTH_*` vẫn nằm trong compose hiện tại nhưng team không nên coi chúng là lớp bảo mật production. n8n user management/hosting phải được cấu hình và kiểm tra riêng trước khi public.

### 8.2 Tạo MySQL Credential trong n8n

Trong n8n:

1. Mở **Credentials**.
2. Chọn **Add credential**.
3. Tìm **MySQL**.
4. Điền:

| Mục | Giá trị |
|---|---|
| Credential name | `MySQL account` |
| Host | `mysql` |
| Port | `3306` |
| Database | `ai_social_saas` |
| User | `ai_social_user` |
| Password | giá trị `MYSQL_PASSWORD` |
| SSL | tắt cho Docker local |

5. Bấm **Test connection**.
6. Chỉ bấm Save khi kết nối thành công.

> Trong n8n container, MySQL host là `mysql`, không phải `localhost` và không phải `127.0.0.1`.

### 8.3 Import 18 workflows

File nguồn:

```text
n8n/workflows/local-active-workflows.json
```

Tại PowerShell ở root repository:

```powershell
docker cp ".\n8n\workflows\local-active-workflows.json" ai_social_n8n:/tmp/workflows.json
docker exec ai_social_n8n n8n import:workflow --input=/tmp/workflows.json
docker restart ai_social_n8n
```

Đợi khoảng 15–30 giây, refresh <http://localhost:5678>.

Phải thấy 18 workflow:

1. Generate Content Ideas
2. Generate Caption
3. Rewrite Caption
4. Create Customer
5. Save Brand Profile
6. Create Post
7. List Workflow Logs
8. List Scheduled Posts
9. List Posts
10. Update Post
11. List Customers
12. Get Customer Detail
13. List Brand Profiles
14. Update Brand Profile
15. Run Schedule Simulation
16. Dashboard Summary
17. Schedule Post
18. Review Post

### 8.4 Gắn lại MySQL credential sau import

Workflow export chỉ chứa tham chiếu credential, không chứa password thật. Trên n8n mới, các MySQL node có thể báo credential bị thiếu.

Với mỗi workflow có MySQL node:

1. Mở workflow.
2. Tìm node có biểu tượng cảnh báo đỏ.
3. Mở node MySQL.
4. Chọn credential `MySQL account` vừa tạo.
5. Bấm Save.

Phải xử lý hết node cảnh báo trước khi test.

### 8.5 Publish/activate workflows

n8n có thể tắt workflow sau import dù file export từng active.

Với từng workflow:

1. Mở workflow.
2. Kiểm tra webhook path đúng như danh sách trong mục 9.
3. Bấm **Publish** hoặc bật **Active**, tuỳ giao diện phiên bản.
4. Save.

Sau khi hoàn tất, restart n8n:

```powershell
docker restart ai_social_n8n
```

Đợi 15–30 giây.

### 8.6 Không dùng webhook-test cho app bình thường

- Đúng: `/webhook/create-customer`
- Sai cho runtime bình thường: `/webhook-test/create-customer`

`/webhook-test/` chỉ hoạt động tạm thời khi workflow đang ở chế độ Listen for test event.

---

## 9. Setup frontend Next.js

### 9.1 Tạo `apps/web/.env.local`

File example trong repo dùng `/webhook-test/`, nên không copy nguyên rồi chạy mà không sửa.

Tạo file:

```text
apps/web/.env.local
```

Dán nội dung:

```env
NEXT_PUBLIC_N8N_CREATE_CUSTOMER_WEBHOOK_URL=http://localhost:5678/webhook/create-customer
NEXT_PUBLIC_N8N_LIST_CUSTOMERS_WEBHOOK_URL=http://localhost:5678/webhook/list-customers
NEXT_PUBLIC_N8N_GET_CUSTOMER_DETAIL_WEBHOOK_URL=http://localhost:5678/webhook/get-customer-detail
NEXT_PUBLIC_N8N_SAVE_BRAND_PROFILE_WEBHOOK_URL=http://localhost:5678/webhook/save-brand-profile
NEXT_PUBLIC_N8N_LIST_BRAND_PROFILES_WEBHOOK_URL=http://localhost:5678/webhook/list-brand-profiles
NEXT_PUBLIC_N8N_UPDATE_BRAND_PROFILE_WEBHOOK_URL=http://localhost:5678/webhook/update-brand-profile
NEXT_PUBLIC_N8N_CREATE_POST_WEBHOOK_URL=http://localhost:5678/webhook/create-post
NEXT_PUBLIC_N8N_GENERATE_CONTENT_IDEAS_WEBHOOK_URL=http://localhost:5678/webhook/generate-content-ideas
NEXT_PUBLIC_N8N_GENERATE_CAPTION_WEBHOOK_URL=http://localhost:5678/webhook/generate-caption
NEXT_PUBLIC_N8N_REWRITE_CAPTION_WEBHOOK_URL=http://localhost:5678/webhook/rewrite-caption
NEXT_PUBLIC_N8N_UPDATE_POST_WEBHOOK_URL=http://localhost:5678/webhook/update-post
NEXT_PUBLIC_N8N_SCHEDULE_POST_WEBHOOK_URL=http://localhost:5678/webhook/schedule-post
NEXT_PUBLIC_N8N_REVIEW_POST_WEBHOOK_URL=http://localhost:5678/webhook/review-post
NEXT_PUBLIC_N8N_LIST_WORKFLOW_LOGS_WEBHOOK_URL=http://localhost:5678/webhook/list-workflow-logs
NEXT_PUBLIC_N8N_LIST_POSTS_WEBHOOK_URL=http://localhost:5678/webhook/list-posts
NEXT_PUBLIC_N8N_LIST_SCHEDULED_POSTS_WEBHOOK_URL=http://localhost:5678/webhook/list-scheduled-posts
NEXT_PUBLIC_N8N_RUN_SCHEDULE_SIMULATION_WEBHOOK_URL=http://localhost:5678/webhook/run-schedule-simulation
NEXT_PUBLIC_N8N_DASHBOARD_SUMMARY_WEBHOOK_URL=http://localhost:5678/webhook/dashboard-summary
```

### 9.2 Cài dependencies

Trong PowerShell:

```powershell
cd apps\web
npm ci
```

Không gửi thư mục `node_modules` cho nhau. Mỗi máy tự chạy `npm ci`.

### 9.3 Chạy frontend

Vẫn trong `apps\web`:

```powershell
npm run dev
```

Khi Terminal hiện URL, mở:

<http://localhost:3000>

Để dừng frontend, nhấn `Ctrl+C` trong cửa sổ PowerShell đang chạy Next.js.

---

## 10. Checklist test local

Không nhập dữ liệu khách hàng thật. Dùng dữ liệu demo.

### 10.1 Kiểm tra hạ tầng

- [ ] Docker Desktop đang chạy.
- [ ] `docker compose ps` hiển thị MySQL và n8n đang Up/Running.
- [ ] <http://localhost:5678> mở được.
- [ ] <http://localhost:3000> mở được.
- [ ] `SHOW TABLES;` hiển thị đủ bốn bảng.
- [ ] 18 workflows đã import.
- [ ] Workflows đã publish/active.
- [ ] MySQL nodes đã chọn đúng credential.

### 10.2 Kiểm tra chức năng

Theo thứ tự:

1. Tạo một customer demo.
2. Mở customer list và customer detail.
3. Tạo brand profile cho customer.
4. Mở brand profile list và chỉnh sửa profile.
5. Tạo post draft.
6. Mở post list và chỉnh sửa post.
7. Chuyển post qua review/approval flow.
8. Schedule post.
9. Chạy schedule simulation.
10. Kiểm tra Dashboard Summary.
11. Kiểm tra Workflow Logs.
12. Nếu AI provider đã cấu hình, test Content Ideas, Generate Caption và Rewrite Caption.

Nếu một trang báo lỗi:

1. ghi URL trang;
2. ghi thao tác vừa bấm;
3. chụp lỗi nhưng che mọi secret;
4. kiểm tra `docker logs ai_social_n8n --tail 100`;
5. kiểm tra execution tương ứng trong n8n.

### 10.3 Kiểm tra dữ liệu

Đăng nhập MySQL như mục 7 và chạy:

```sql
SELECT COUNT(*) FROM customers;
SELECT COUNT(*) FROM brand_profiles;
SELECT COUNT(*) FROM posts;
SELECT COUNT(*) FROM workflow_logs;
```

Sau test phải có số dòng phù hợp với dữ liệu demo vừa tạo.

---

## 11. Dừng và mở lại an toàn

### Dừng frontend

Nhấn `Ctrl+C` trong Terminal chạy Next.js.

### Dừng Docker nhưng giữ dữ liệu

Tại root repository:

```powershell
docker compose down
```

Lệnh này giữ volumes và dữ liệu.

### Mở lại lần sau

```powershell
docker compose up -d
cd apps\web
npm run dev
```

### Lệnh nguy hiểm

```powershell
docker compose down -v
```

`-v` xóa MySQL data và n8n data. Không chạy nếu chưa có phê duyệt cụ thể và backup đã kiểm tra.

---

## 12. Backup local trước khi chuyển máy hoặc thay đổi lớn

Tạo thư mục backup ngoài repository hoặc trong folder được mã hoá. Không commit backup.

### 12.1 Backup MySQL

Tại root repository trong PowerShell:

```powershell
New-Item -ItemType Directory -Force .\private-backups

docker exec ai_social_mysql sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > .\private-backups\mysql-backup.sql
```

Kiểm tra file không rỗng:

```powershell
Get-Item .\private-backups\mysql-backup.sql
```

`mysql-backup.sql` chứa dữ liệu và phải được xem là secret.

### 12.2 Backup workflows

```powershell
docker exec ai_social_n8n n8n export:workflow --all --output=/tmp/workflows-backup.json
docker cp ai_social_n8n:/tmp/workflows-backup.json .\private-backups\workflows-backup.json
```

### 12.3 Backup credentials n8n

Không export credentials dạng decrypted.

Nếu cần backup credentials, dùng chức năng export mặc định của n8n và lưu file trong nơi mã hoá. Phải giữ đúng `N8N_ENCRYPTION_KEY` để có thể đọc credentials đã mã hoá sau này.

Không đưa bất kỳ credential backup nào vào ZIP bàn giao công khai.

---

## 13. Kiểm tra frontend trước khi bàn giao cho developer

Trong `apps/web`:

```powershell
npm ci
npm run lint
npm run build
```

Điều kiện tối thiểu:

- `npm run build` thành công;
- không có TypeScript build error;
- lỗi lint nếu có phải được ghi lại, không được bỏ qua âm thầm.

Repository hiện không có test script tự động trong `apps/web/package.json`, nên không được tuyên bố “tests passed” chỉ vì build thành công. Checklist browser ở mục 10 vẫn bắt buộc.

---

## 14. Cảnh báo production — chưa được deploy công khai ở trạng thái hiện tại

### Vì sao chưa an toàn?

1. Không có authentication trong code đang chạy.
2. Bất kỳ ai biết URL webhook có thể gọi workflow.
3. Frontend dùng biến `NEXT_PUBLIC_N8N_*`, nghĩa là URL webhook hiện trong browser.
4. `customers`, `brand_profiles` và `posts` chưa có `user_id`.
5. SQL workflow chưa lọc theo tenant.
6. Không có internal API key hoặc server-side proxy bảo vệ n8n.
7. MySQL hiện chỉ phù hợp local demo.

Nếu deploy frontend + n8n hiện tại công khai, người lạ có thể xem/sửa dữ liệu hoặc tiêu thụ AI credits. Vì vậy **không làm theo `docs/21-DEPLOYMENT-GUIDE.md` như một công thức sẵn sàng chạy**. File đó mô tả target sau Phase 5A, trong khi Phase 5A chưa được implement.

### Điều kiện bắt buộc trước public production

Phải có developer đủ kinh nghiệm hoàn thành và review:

- [ ] tích hợp authentication thật;
- [ ] bảo vệ tất cả private routes;
- [ ] thêm `user_id` vào các bảng tenant;
- [ ] migration/backfill dữ liệu có kiểm soát;
- [ ] mọi SELECT/INSERT/UPDATE/DELETE lọc theo authenticated user;
- [ ] kiểm thử User A không xem/sửa được dữ liệu User B;
- [ ] chuyển n8n calls qua server-side API/proxy hoặc cơ chế internal authentication tương đương;
- [ ] webhook từ chối request thiếu/không hợp lệ với 401/403;
- [ ] input validation và SQL parameterization;
- [ ] rate limiting;
- [ ] CORS đúng domain;
- [ ] managed MySQL có TLS, backup và quyền user tối thiểu;
- [ ] n8n dùng HTTPS, persistent volume và secret manager;
- [ ] không public n8n editor cho Internet nếu không có lớp bảo vệ phù hợp;
- [ ] monitoring, alert và rollback;
- [ ] security review trước khi mời user thật.

---

## 15. Kiến trúc production khuyến nghị sau khi hoàn tất bảo mật

Một hướng triển khai:

```text
Vercel — Next.js frontend + server-side API
  ↓ authenticated/internal requests
n8n Cloud hoặc n8n self-hosted có HTTPS + persistent storage
  ↓ TLS
Managed MySQL có backup
```

Dịch vụ cụ thể có thể thay đổi. Với team low-tech:

- n8n Cloud dễ vận hành hơn self-host Fly.io nhưng có thể tốn phí;
- managed MySQL dễ backup hơn tự quản Docker server;
- Vercel phù hợp Next.js;
- phải kiểm tra bảng giá hiện tại thay vì dựa vào docs cũ.

### Thứ tự triển khai đúng

1. Hoàn tất bảo mật và tenant isolation trên local.
2. Tạo staging database trống.
3. Chạy schema/migration trên staging.
4. Deploy n8n staging và import workflows.
5. Tạo credentials staging bằng secret mới.
6. Deploy frontend staging.
7. Test hai user độc lập.
8. Security review.
9. Tạo production resources.
10. Deploy production từ commit đã được review.
11. Smoke test.
12. Chỉ sau đó mới mời beta users.

---

## 16. Hướng dẫn Vercel sau khi code đã production-ready

Phần này không thay thế điều kiện bảo mật ở mục 14.

1. Đăng nhập Vercel bằng Vercel Team của công ty.
2. **Add New → Project**.
3. Import GitHub repository.
4. Đặt **Root Directory** là:

```text
apps/web
```

5. Framework phải được nhận diện là Next.js.
6. Install command mặc định: `npm install` hoặc `npm ci` theo Vercel.
7. Build command: `npm run build`.
8. Thêm environment variables production đã được thiết kế lại.
9. Không dùng URL `localhost`.
10. Không đưa backend secret vào biến `NEXT_PUBLIC_`.
11. Deploy staging trước.
12. Chỉ promote production khi checklist security và smoke test đạt.

> Trong code hiện tại, 18 URL n8n mang tiền tố `NEXT_PUBLIC_`. Đây là thiết kế local MVP và phải được security review trước public production.

---

## 17. Setup MySQL cloud sau khi code đã production-ready

1. Tạo MySQL instance thuộc tài khoản team.
2. Chọn region gần nơi host n8n.
3. Bật backup theo nhu cầu kinh doanh.
4. Dùng TLS nếu provider hỗ trợ/yêu cầu.
5. Tạo database và application user có quyền tối thiểu.
6. Không dùng root account cho n8n production.
7. Chạy schema/migrations đã được review.
8. Kiểm tra đủ bảng/index/constraints.
9. Lưu connection details trong secret manager của nơi host n8n.
10. Không đưa connection string vào frontend/Vercel public env.

Nếu cần chuyển dữ liệu local lên cloud, phải dùng `mysqldump`/restore theo kế hoạch riêng, kiểm tra dữ liệu nhạy cảm và backup trước. Không copy database dump qua chat/email thường.

---

## 18. Setup n8n production sau khi code đã production-ready

Bất kể dùng n8n Cloud hay self-hosted, phải có:

- HTTPS;
- persistent storage;
- backup;
- stable `N8N_ENCRYPTION_KEY`;
- MySQL credential cloud;
- AI provider secret;
- editor access giới hạn;
- webhook authentication;
- environment variables qua secret manager;
- 18 workflows import, gắn credential, publish và smoke test.

Webhook production dùng dạng:

```text
https://N8N_DOMAIN/webhook/create-customer
```

Không dùng:

```text
/webhook-test/
localhost
```

Không copy local `.env` nguyên file lên production. Tạo secret mới cho production.

---

## 19. Checklist smoke test sau mỗi deployment tương lai

Chỉ dùng sau khi authentication và tenant isolation đã implement.

### Hạ tầng

- [ ] Frontend HTTPS hoạt động.
- [ ] n8n HTTPS hoạt động.
- [ ] MySQL không public ngoài mạng cần thiết.
- [ ] n8n kết nối MySQL bằng TLS/credential production.
- [ ] Không có localhost URL trong production env.

### Bảo mật

- [ ] Truy cập dashboard khi chưa đăng nhập bị từ chối.
- [ ] Request không có auth bị 401/403.
- [ ] User A không thấy customer/post của User B.
- [ ] User A không sửa/xóa dữ liệu User B.
- [ ] URL/secret backend không xuất hiện trong browser bundle.
- [ ] AI endpoint có rate limit.

### Chức năng

- [ ] Customer CRUD.
- [ ] Brand profile CRUD.
- [ ] Post draft/update/list.
- [ ] Generate Ideas/Caption/Rewrite.
- [ ] Approval flow.
- [ ] Schedule simulation.
- [ ] Dashboard summary.
- [ ] Workflow logs không chứa secret/full sensitive payload.

### Vận hành

- [ ] Logs không có secret.
- [ ] Backup gần nhất thành công.
- [ ] Alert đến đúng người.
- [ ] Rollback đã được thử trên staging.

---

## 20. Troubleshooting local

### Docker báo không chạy

- Mở Docker Desktop.
- Chờ engine báo Running.
- Chạy lại `docker compose up -d`.

### Port 3306 bị chiếm

Kiểm tra:

```powershell
Get-NetTCPConnection -LocalPort 3306 -ErrorAction SilentlyContinue
```

Dừng MySQL khác hoặc đổi `MYSQL_PORT` trong `.env`, ví dụ `3307`. n8n vẫn dùng host `mysql`, port container `3306`.

### Port 5678 bị chiếm

Kiểm tra:

```powershell
Get-NetTCPConnection -LocalPort 5678 -ErrorAction SilentlyContinue
```

Đổi `N8N_PORT` trong `.env`, ví dụ `5679`, rồi đổi mọi frontend URL từ `localhost:5678` thành `localhost:5679`.

### Frontend báo “Missing n8n webhook URL”

- kiểm tra `apps/web/.env.local`;
- kiểm tra đủ 18 biến;
- restart `npm run dev` sau khi sửa env.

### Webhook trả 404

- workflow chưa publish/active;
- URL đang dùng `/webhook-test/` thay vì `/webhook/`;
- n8n chưa restart sau import;
- path trong workflow và `.env.local` không khớp.

### MySQL node lỗi credential

- Host phải là `mysql`;
- Port là `3306`;
- Database là `ai_social_saas`;
- chọn credential `MySQL account` trong node;
- password phải khớp `.env` được dùng lúc volume MySQL tạo lần đầu.

Nếu thay password trong `.env` sau khi volume đã tạo, MySQL user cũ không tự đổi password. Không reset volume để chữa nhanh nếu có dữ liệu.

### AI workflow lỗi

- kiểm tra ba biến `NINEROUTER_*`;
- nếu provider chạy trên host, URL trong Docker dùng `host.docker.internal`;
- model name phải đúng với provider;
- xem execution log trong n8n nhưng không chụp màn hình chứa API key.

### Frontend build lỗi

```powershell
cd apps\web
npm ci
npm run build
```

Gửi toàn bộ phần error cho developer; không xóa ngẫu nhiên `package-lock.json`.

---

## 21. Vận hành hằng ngày

### Mở hệ thống local

```powershell
cd C:\Projects\AI-agent-socialMediaPosting
docker compose up -d
cd apps\web
npm run dev
```

### Đóng an toàn

1. Nhấn `Ctrl+C` để dừng frontend.
2. Quay về root:

```powershell
cd ..\..
docker compose down
```

### Khi có code mới

1. Developer làm branch riêng.
2. Mở Pull Request.
3. Một người khác review.
4. Chạy lint/build và smoke test.
5. Chỉ merge khi rõ migration/workflow impact.
6. Backup trước mọi thay đổi database hoặc n8n lớn.

---

## 22. Phân quyền và bàn giao nội bộ

### GitHub

- ít nhất hai Owner/Admin;
- bật branch protection cho `main`;
- developer không push trực tiếp lên `main`.

### n8n

- mỗi người có account riêng nếu gói/hosting hỗ trợ;
- không dùng chung owner password qua chat;
- hạn chế quyền xem credentials;
- không export credentials decrypted.

### Database

- production không dùng root cho app;
- chỉ admin database được xem password;
- backup được mã hoá;
- test restore ở staging.

### AI provider

- dùng key thuộc organization/team;
- đặt usage limit và billing alert;
- rotate key khi người quản lý rời team;
- không expose key cho frontend.

---

## 23. Checklist bàn giao cuối cùng

### Local MVP

- [ ] Team đã giải nén/clone code.
- [ ] Node.js 22 hoạt động.
- [ ] Docker Desktop hoạt động.
- [ ] Root `.env` do team tự tạo và không được commit.
- [ ] `apps/web/.env.local` do team tự tạo và không được commit.
- [ ] MySQL và n8n containers chạy.
- [ ] Bốn bảng được tạo.
- [ ] MySQL credential trong n8n test thành công.
- [ ] 18 workflows được import.
- [ ] Tất cả workflow cần thiết đã publish/active.
- [ ] Frontend mở ở localhost:3000.
- [ ] CRUD/demo flow chạy được.
- [ ] AI flow chạy được hoặc được ghi rõ chưa có provider.
- [ ] Team biết cách stop mà không xóa volume.
- [ ] Team đã backup key `N8N_ENCRYPTION_KEY` trong password manager.

### Trước production

- [ ] Team hiểu current commit chưa production-ready.
- [ ] Authentication đã implement thật, không chỉ có docs.
- [ ] Tenant isolation đã implement và test hai user.
- [ ] Webhook authentication/server proxy đã implement.
- [ ] Database migration đã review.
- [ ] n8n/MySQL không mở public thiếu bảo vệ.
- [ ] Backup/monitoring/rollback hoạt động.
- [ ] Security review hoàn tất.
- [ ] Staging smoke test đạt.

---

## 24. Các file quan trọng trong repository

```text
README.md
AGENTS.md
docker-compose.yml
docker/mysql/init/001_init.sql
apps/web/package.json
apps/web/.env.local.example
apps/web/src/lib/n8n-client.ts
n8n/workflows/local-active-workflows.json
n8n/workflows/local-active-workflows.validation.json
n8n/workflows/README.md
docs/16-CURRENT-STATE.md
docs/18-PRODUCTION-READINESS-ROADMAP.md
docs/19-AUTHENTICATION-IMPLEMENTATION.md
docs/20-PRODUCTION-CHECKLIST.md
docs/21-DEPLOYMENT-GUIDE.md
```

Nếu docs mâu thuẫn:

1. `docs/16-CURRENT-STATE.md` là tài liệu trạng thái hiện tại;
2. kiểm tra source, schema và workflow export;
3. các file production roadmap/deployment là target, không phải bằng chứng feature đã có.

---

## 25. Mẫu hồ sơ nội bộ của team

Không điền secret trực tiếp vào file Markdown. Dùng password manager cho secret.

```text
GitHub repository URL:
GitHub owners:
Người phụ trách kỹ thuật chính:
Người dự phòng:
Máy local demo đang dùng:
Ngày backup MySQL gần nhất:
Ngày backup n8n gần nhất:
Nơi lưu N8N_ENCRYPTION_KEY (chỉ ghi tên vault, không ghi value):
AI provider organization:
AI usage/billing owner:
Staging frontend URL:
Staging n8n URL:
Production frontend URL:
Production n8n URL:
Managed MySQL provider/project:
Ngày security review gần nhất:
Ngày smoke test gần nhất:
```

---

## 26. Tóm tắt ngắn cho người quản lý

- Bản bàn giao chạy được dưới dạng local MVP.
- Backend local là n8n; database local là MySQL Docker.
- Setup lần đầu: tạo hai env file → Docker up → tạo n8n owner/MySQL credential → import 18 workflows → publish → chạy frontend.
- Secret không nằm trong ZIP và phải do team tự tạo.
- Chưa được public production vì chưa có authentication và tenant isolation.
- Muốn production phải thuê developer hoàn tất Phase 5A security và test hai-user isolation trước.
