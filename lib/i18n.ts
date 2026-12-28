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
  "Tạo video đỉnh cao - Không giới hạn sáng tạo!":"Create amazing videos — unleash your creativity!",
  "Tạo video AI chuyên nghiệp":"Create professional AI videos","nhanh chóng và dễ dàng":"quickly and easily",
  "Nhập mô tả video của bạn":"Describe your video","Chọn phong cách":"Choose a style","Tự nhiên":"Natural","Hoạt hình":"Animated","Điện ảnh":"Cinematic",
  "Ảnh tham chiếu (bắt buộc)":"Reference image (required)","Ảnh tham chiếu (không bắt buộc)":"Reference image (optional)",
  "Chọn ảnh để tạo Image-to-Video":"Choose an image for Image-to-Video","Có thể thêm ảnh tham chiếu":"You can add a reference image",
  "Model video":"Video model","Thời lượng":"Duration","giây":"seconds","Ngang 16:9":"Landscape 16:9","Dọc 9:16":"Portrait 9:16","Vuông 1:1":"Square 1:1",
  "Chi phí dự kiến / lượt":"Estimated cost / generation","Chưa có giá xác minh":"No verified price available","Xác nhận & tạo video":"Confirm & create video",
  "Video của anh":"Your videos","Video đã tạo sẽ xuất hiện ở đây.":"Your generated videos will appear here.",
  "Mở / tải MP4":"Open / download MP4","Đang xử lý":"Processing","Đã thất bại":"Failed",
  "Nhập mô tả video của bạn":"Describe your video","Text-to-Video":"Text-to-Video","Image-to-Video":"Image-to-Video",
  "Email":"Email","Ví dụ: Không mở được mục nạp tiền":"Example: Cannot open the top-up page",
  "Anh cần hỗ trợ về…":"What do you need help with…","Mô tả yêu cầu cần admin hỗ trợ…":"Describe what you need help with…"
};

const attributeTranslations: Record<string,string> = {
  "Nhắn tin cho MyGPT...":"Message MyGPT...","Nhập mật khẩu":"Enter password","Nhập lại mật khẩu":"Confirm password",
  "Nhập tên hiển thị":"Enter display name","Ít nhất 8 ký tự":"At least 8 characters","Xác nhận mật khẩu mới":"Confirm new password",
  "Ví dụ: Một cô gái xinh đẹp đang nhảy múa trên bãi biển...":"Example: A dancer performing on a beach...",
  "Chọn ảnh để tạo Image-to-Video":"Choose an image for Image-to-Video",
  "Đính kèm ảnh / file":"Attach image / file","Đính kèm ảnh hoặc tệp":"Attach image or file",
  "Đóng menu":"Close menu","Mở menu":"Open menu","Mở menu tài khoản":"Open account menu",
  "Quay lại":"Back","Xóa tệp":"Remove file"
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
