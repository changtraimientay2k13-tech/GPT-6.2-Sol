"use client";

const translations: Record<string,string> = {
  "Mới":"New chat","Gần đây":"Recent","Chưa có cuộc trò chuyện":"No conversations yet",
  "Cuộc trò chuyện mới":"New conversation","Đổi tên":"Rename","Xóa":"Delete","Sao chép":"Copy","Đã chép":"Copied",
  "Nhắn tin cho MyGPT...":"Message MyGPT...","Đính kèm ảnh hoặc tệp":"Attach image or file","Đính kèm ảnh / file":"Attach image / file",
  "Xóa tệp":"Remove file","Gửi tin nhắn":"Send message","MyGPT có thể mắc lỗi. Hãy kiểm tra thông tin quan trọng.":"MyGPT can make mistakes. Check important information.",
  "Đang tải...":"Loading...","Đang xử lý...":"Processing...","Đang gửi...":"Sending...","Quay lại":"Back","Đóng menu":"Close menu",
  "Tài khoản":"Account","Danh mục":"Categories","Video AI Studio":"Video AI Studio","Tổng quan tài khoản":"Account overview",
  "Kích hoạt key":"Activate key","Ví & nạp tiền":"Wallet & top up","Mua token":"Buy tokens","Lịch sử":"History",
  "Liên hệ hỗ trợ":"Support","Cài đặt":"Settings","Chỉnh sửa thông tin":"Edit profile","Đổi mật khẩu":"Change password",
  "Nạp tiền":"Top up","Lịch sử giao dịch":"Transaction history","Tích hợp API":"API integration","Liên hệ admin":"Contact admin",
  "Báo lỗi":"Report a problem","Số dư:":"Balance:","Thành viên":"Member",
  "Chế độ tối":"Dark mode","Chế độ nhà phát triển":"Developer mode","Tiếng Việt":"Vietnamese","English":"English",
  "GIAO DIỆN":"APPEARANCE","DEV":"DEVELOPER","NGÔN NGỮ":"LANGUAGE","PHÁP LÝ & CHÍNH SÁCH":"LEGAL & POLICIES",
  "THÔNG TIN":"INFORMATION","Điều khoản & Điều kiện":"Terms & Conditions","Chính sách Bảo mật":"Privacy Policy",
  "Chính sách Hoàn tiền":"Refund Policy","Phiên bản":"Version","Nhận thông báo tài khoản qua email":"Receive account notifications by email",
  "Lưu cài đặt":"Save settings","Đã lưu cài đặt thành công.":"Settings saved successfully.","Đăng xuất":"Sign out",
  "Nội dung chính sách chính thức cần được quản trị viên cung cấp và xác nhận trước khi công bố. Vui lòng liên hệ quản trị viên để nhận bản hiện hành.":"Official policy content must be provided and approved by the administrator before publication. Please contact the administrator for the current version.",
  "Đăng nhập để sử dụng":"Sign in to continue","Trải nghiệm đầy đủ tính năng":"Experience all features","Đăng nhập":"Sign in",
  "Đăng ký":"Create account","Tạo tài khoản":"Create account","Tiếp tục với Google":"Continue with Google","Mật khẩu":"Password",
  "Nhập mật khẩu":"Enter password","Nhập lại mật khẩu":"Confirm password","Quên mật khẩu?":"Forgot password?",
  "Gửi liên kết đặt lại mật khẩu":"Send password reset link","Quay lại đăng nhập":"Back to sign in","Kết nối bảo mật":"Secure connection",
  "Tên hiển thị":"Display name","Email tài khoản":"Account email","Chọn ảnh đại diện":"Choose profile picture","Lưu thông tin":"Save profile",
  "Ảnh JPG, PNG hoặc WebP, tối đa 2 MB.":"JPG, PNG or WebP image, up to 2 MB.","Mật khẩu hiện tại":"Current password",
  "Mật khẩu mới":"New password","Nhập lại mật khẩu mới":"Confirm new password","Cập nhật mật khẩu":"Update password",
  "Gửi liên kết đặt lại qua email":"Send password reset email","Khu vực quản lý khóa API chưa được kết nối với hệ thống cấp khóa. Chưa hiển thị khóa hoặc thông tin giả.":"API key management is not connected yet. No keys or placeholder information are shown.",
  "Mô tả lỗi gặp phải, thao tác dẫn đến lỗi và kết quả mong muốn. Yêu cầu sẽ được lưu vào hộp thư quản trị.":"Describe the issue, steps to reproduce it, and expected result. Your report will be sent to the admin inbox.",
  "Tiêu đề lỗi":"Issue title","Mô tả chi tiết":"Detailed description","Gửi báo lỗi":"Submit report",
  "Số dư ví":"Wallet balance","VNĐ khả dụng":"Available VND","Token còn lại":"Remaining tokens","Token khả dụng":"Available tokens",
  "Key kích hoạt":"Activation keys","đang hoạt động":"active","Bắt đầu sử dụng":"Get started","Kích hoạt key hoặc nạp số dư để sử dụng các dịch vụ AI.":"Activate a key or top up your balance to use AI services.",
  "Xác nhận kích hoạt":"Activate","Gói token":"Token packages","Giá và định mức sẽ do quản trị viên cấu hình ở bước tiếp theo.":"Prices and limits will be configured by the administrator in a later step.",
  "Làm mới":"Refresh","Chưa có giao dịch nào.":"No transactions yet.","Thời gian":"Date","Nội dung":"Description","Số tiền":"Amount",
  "Anh có thể liên hệ quản trị viên qua một trong ba kênh dưới đây.":"You can contact the administrator through any of the channels below.",
  "Điện thoại":"Phone","Hoặc gửi yêu cầu hỗ trợ":"Or submit a support request","Nội dung sẽ được lưu trong hệ thống để quản trị viên tiếp nhận.":"Your message will be saved for the administrator.",
  "Tiêu đề":"Subject","Gửi yêu cầu hỗ trợ":"Send support request","© GPT-6.2 Sol · Quản lý tài khoản và dịch vụ AI.":"© GPT-6.2 Sol · Account and AI service management.",
  "Ví & Nạp tiền":"Wallet & Top Up","Nạp tiền để nhận Token và sử dụng các tính năng cao cấp":"Top up to receive tokens and use premium features",
  "Số dư hiện tại":"Current balance","Token tương đương":"Equivalent tokens","Chọn mệnh giá nạp tiền":"Choose a top-up amount",
  "Quét mã QR để chuyển khoản":"Scan QR code to transfer","Chưa có ảnh QR thanh toán thật":"Payment QR image is unavailable",
  "Nội dung chuyển khoản:":"Transfer description:","Chưa tạo mã nạp tiền":"No top-up code created","Tạo mã nạp tiền":"Create top-up code",
  "Đã sao chép mã chuyển khoản.":"Transfer code copied.","Số tiền cần chuyển":"Transfer amount","Token dự kiến":"Expected tokens",
  "Lưu ý quan trọng":"Important notice","Kiểm tra giao dịch":"Check transaction","Đang kiểm tra…":"Checking…",
  "Tạo video AI chuyên nghiệp":"Create professional AI videos","nhanh chóng và dễ dàng":"quickly and easily",
  "Nhập mô tả video của bạn":"Describe your video","Chọn phong cách":"Choose a style","Tự nhiên":"Natural","Hoạt hình":"Animated","Điện ảnh":"Cinematic",
  "Ảnh tham chiếu (bắt buộc)":"Reference image (required)","Ảnh tham chiếu (không bắt buộc)":"Reference image (optional)",
  "Chọn ảnh để tạo Image-to-Video":"Choose an image for Image-to-Video","Có thể thêm ảnh tham chiếu":"You can add a reference image",
  "Model video":"Video model","Thời lượng":"Duration","giây":"seconds","Ngang 16:9":"Landscape 16:9","Dọc 9:16":"Portrait 9:16","Vuông 1:1":"Square 1:1",
  "Chi phí dự kiến / lượt":"Estimated cost / generation","Chưa có giá xác minh":"No verified price available","Xác nhận & tạo video":"Confirm & create video",
  "Video của anh":"Your videos","Video đã tạo sẽ xuất hiện ở đây.":"Your generated videos will appear here.",
  "Mở / tải MP4":"Open / download MP4","Đang xử lý":"Processing","Đã thất bại":"Failed",
  "Text-to-Video":"Text-to-Video","Image-to-Video":"Image-to-Video",
  "Email":"Email","Ví dụ: Không mở được mục nạp tiền":"Example: Cannot open the top-up page",
  "Anh cần hỗ trợ về…":"What do you need help with…","Mô tả yêu cầu cần admin hỗ trợ…":"Describe what you need help with…",
  "Lịch sử được lưu trên trình duyệt này.":"History is saved in this browser.",
  "Tạo video đỉnh cao - Không giới hạn sáng tạo!":"Create amazing videos — unleash your creativity!",
  "Trải nghiệm đầy đủ tính năng Video AI Studio":"Enjoy all Video AI Studio features",
  "Hôm nay mày muốn hỏi gì?":"What would you like to ask today?",
  "Trò chuyện với AI cá nhân được kết nối qua A6API.":"Chat with your personal AI powered by A6API.",
  "Giải thích một chủ đề khó hiểu":"Explain a difficult topic",
  "Viết code giúp tao":"Help me write code",
  "Lên kế hoạch cho một dự án":"Plan a project",
  "Bạn":"You","Đổi giao diện":"Switch appearance","Mở menu ứng dụng":"Open app menu",
  "Máy chủ trả về lỗi":"Server returned an error","API gặp lỗi.":"API error.",
  "Trình duyệt không nhận được dữ liệu streaming.":"The browser did not receive streaming data.",
  "API không trả về nội dung. Hãy kiểm tra khả năng hỗ trợ streaming của A6API.":"The API returned no content. Check whether A6API supports streaming.",
  "Đã xảy ra lỗi không xác định.":"An unknown error occurred.",
  "Vui lòng chọn ảnh tham chiếu để sử dụng Image-to-Video.":"Please choose a reference image for Image-to-Video.",
  "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.":"Your session has expired. Please sign in again.",
  "Không tải được model":"Could not load models","Không tạo được video":"Could not create video",
  "Ảnh tham chiếu tối đa 10 MB.":"Reference images must be 10 MB or smaller.",
  "Tạm khóa tạo video để tránh trừ tiền không rõ giá.":"Video generation is paused until its price is verified.",
  "Tương đương":"Equivalent to","giá đã giảm 30%.":"30% discounted price.",
  "Đang tải danh sách model từ A6API...":"Loading models from A6API...",
  "Chưa nhận được model video. Cần xác minh danh mục model/endpoint của A6API.":"No video models received. Verify the A6API model catalog/endpoint.",
  "Cần admin đối soát":"Requires administrator review","Đã thất bại":"Failed",
  "Giá phải được cấu hình từ bảng giá đã xác minh của A6API. Không gửi lại tác vụ nếu lần trước chưa rõ trạng thái để tránh phát sinh phí trùng.":"Prices must match the verified A6API price list. Do not resubmit a task with an unknown status to avoid duplicate charges.",
  "Không tải được ảnh. Kiểm tra cấu hình kho ảnh avatars:":"Could not upload the image. Check the avatars storage configuration:",
  "Đã cập nhật hồ sơ thành công.":"Profile updated successfully.",
  "Không thể cập nhật hồ sơ.":"Could not update profile.",
  "Mật khẩu hiện tại không chính xác.":"Current password is incorrect.",
  "Đã đổi mật khẩu thành công.":"Password changed successfully.",
  "Không thể đổi mật khẩu.":"Could not change password.",
  "Đã tiếp nhận yêu cầu":"Your request has been received",
  "Đã tạo mã nạp tiền riêng cho đơn này. Chỉ chuyển khoản sau khi kiểm tra đúng số tiền và nội dung.":"A unique top-up code has been created. Transfer only after checking the amount and transfer description.",
  "Ngân hàng/SePay chưa xác nhận giao dịch cho đơn này. Anh vui lòng đợi rồi kiểm tra lại.":"The bank/SePay has not confirmed this transaction yet. Please wait and check again.",
  "Mã nạp đã hết hạn. Vui lòng tạo mã nạp mới trước khi chuyển khoản.":"The top-up code has expired. Create a new code before transferring.",
  "Đơn nạp đang cần quản trị viên đối soát. Token chưa được cộng tự động.":"This top-up requires administrator review. Tokens have not been credited.",
  "Chưa có ảnh QR thanh toán thật":"A live payment QR image is unavailable",
  "Ảnh QR MB Bank chưa tải được. Vui lòng kiểm tra lại tệp IMG_5362.jpeg trong thư mục public.":"The MB Bank QR image could not be loaded. Check IMG_5362.jpeg in the public folder.",
  "Chuyển đúng số tiền và chính xác nội dung chuyển khoản hiển thị ở trên.":"Transfer the exact amount using the transfer description shown above.",
  "Chuyển sai hoặc thiếu nội dung sẽ không được tự động cộng Token; cần liên hệ quản trị viên để đối soát.":"Incorrect or missing transfer details will not be credited automatically. Contact the administrator for review.",
  "Vui lòng chờ 1–3 phút để giao dịch được ghi nhận sau khi ngân hàng xác nhận. Token chỉ được cộng sau khi giao dịch được xác minh.":"Allow 1–3 minutes for the transaction to be recorded after bank confirmation. Tokens are credited only after verification.",
  "Mỗi lần nạp hãy tạo mã riêng và nhập đúng mã đó khi chuyển khoản. Quét QR NAPAS tĩnh có thể không phát sinh webhook từ SePay; để tự động đối soát, cần kiểm tra loại giao dịch QR với ngân hàng/SePay trước.":"Create a unique code for each top-up and enter it exactly in the transfer description. Static NAPAS QR payments may not trigger a SePay webhook; confirm QR transaction support with the bank/SePay for automatic reconciliation.",
  "Chủ tài khoản ngân hàng:":"Bank account holder:",
  "Chưa tạo mã nạp tiền":"No top-up code created","Đã thanh toán":"Paid","Đang chờ thanh toán":"Awaiting payment",
  "Đã hết hạn":"Expired","Cần đối soát":"Requires review","Sao chép":"Copy",
  "Tạo mã nạp tiền":"Create top-up code","Kiểm tra giao dịch":"Check transaction",
  "Chưa cấu hình Supabase trên Vercel. Vui lòng thêm biến môi trường rồi redeploy.":"Supabase is not configured on Vercel. Add the environment variables and redeploy.",
  "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.":"Invalid session. Please sign in again.",
  "Không tìm thấy hồ sơ để lưu. Vui lòng đăng xuất rồi đăng nhập lại.":"Profile not found. Please sign out and sign in again.",
  "Không lưu được cài đặt. Vui lòng thử lại.":"Could not save settings. Please try again.",
  "Không đồng bộ được cài đặt lên tài khoản. Lựa chọn vẫn được giữ trên thiết bị này.":"Could not sync settings to your account. Your choice is still saved on this device."
  "Thay đổi được áp dụng ngay, tự lưu trên thiết bị và đồng bộ với tài khoản. Các tùy chọn khác được lưu bằng nút bên dưới.":"Changes apply immediately, are saved on this device and synced to your account. Save the remaining options with the button below.",
  "Chế độ tối và ngôn ngữ được áp dụng ngay, tự lưu trên thiết bị và đồng bộ với tài khoản. Các tùy chọn khác được lưu bằng nút bên dưới.":"Dark mode and language apply immediately, are saved on this device and synced to your account. Save the remaining options with the button below.",
  "Trải nghiệm đầy đủ tính năng":"Enjoy all features","Đang tạo…":"Creating…","Đang lưu…":"Saving…","Đang cập nhật…":"Updating…","Đang tải…":"Loading…","Đang gửi…":"Sending…",
  "Chọn ảnh đại diện":"Choose profile picture","Lưu thông tin":"Save profile","Cập nhật mật khẩu":"Update password","Đã lưu cài đặt thành công.":"Settings saved successfully."

};

const attributeTranslations: Record<string,string> = {
  "Nhắn tin cho MyGPT...":"Message MyGPT...","Nhập mật khẩu":"Enter password","Nhập lại mật khẩu":"Confirm password",
  "Nhập tên hiển thị":"Enter display name","Ít nhất 8 ký tự":"At least 8 characters","Xác nhận mật khẩu mới":"Confirm new password",
  "Ví dụ: Một cô gái xinh đẹp đang nhảy múa trên bãi biển...":"Example: A dancer performing on a beach...",
  "Chọn ảnh để tạo Image-to-Video":"Choose an image for Image-to-Video",
  "Đính kèm ảnh / file":"Attach image / file","Đính kèm ảnh hoặc tệp":"Attach image or file",
  "Đóng menu":"Close menu","Mở menu":"Open menu","Mở menu tài khoản":"Open account menu",
  "Quay lại":"Back","Xóa tệp":"Remove file","Đổi giao diện":"Switch appearance",
  "Đổi tên":"Rename","Xóa":"Delete","Mở menu ứng dụng":"Open app menu",
  "Mã QR chuyển khoản MB Bank":"MB Bank transfer QR code","Ảnh đại diện":"Profile picture"
};

export function observeSolTranslations() {
  if (typeof window === "undefined") return () => {};
  let language = localStorage.getItem("sol-language") === "en" ? "en" : "vi";
  const originalText = new WeakMap<Text,string>();
  const originalAttrs = new WeakMap<Element,Map<string,string>>();
  const translateNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text;
      const parent = textNode.parentElement;
      if (!parent || parent.closest("script,style,textarea,input,pre,code,.markdown")) return;
      const current = textNode.nodeValue || "";
      const original = originalText.get(textNode);
      const source = original !== undefined && current === translations[original] ? original : current;
      if (original === undefined || current !== translations[original]) originalText.set(textNode, source);
      const trimmed = source.trim();
      if (!trimmed) return;
      const translated = language === "en" ? translations[trimmed] : trimmed;
      if (translated && translated !== trimmed) {
        const leading = source.match(/^\s*/)?.[0] || "";
        const trailing = source.match(/\s*$/)?.[0] || "";
        textNode.nodeValue = leading + translated + trailing;
      } else if (language === "vi" && current !== source) textNode.nodeValue = source;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    for (const attr of ["placeholder","aria-label","title","alt"]) {
      const value = element.getAttribute(attr);
      if (value === null) continue;
      let map = originalAttrs.get(element);
      if (!map) { map = new Map(); originalAttrs.set(element,map); }
      const old = map.get(attr);
      const source = old !== undefined && value === attributeTranslations[old] ? old : value;
      if (old === undefined || value !== attributeTranslations[old]) map.set(attr,source);
      const translated = language === "en" ? attributeTranslations[source] : source;
      if (translated && translated !== value) element.setAttribute(attr,translated);
    }
    for (const child of Array.from(element.childNodes)) translateNode(child);
  };
  const apply = () => translateNode(document.body);
  apply();
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") translateNode(record.target);
      for (const node of Array.from(record.addedNodes)) translateNode(node);
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  const onLanguage = (event: Event) => {
    const value = (event as CustomEvent<string>).detail;
    language = value === "en" ? "en" : "vi";
    apply();
  };
  window.addEventListener("sol-language-change",onLanguage);
  return () => { observer.disconnect(); window.removeEventListener("sol-language-change",onLanguage); };
}
