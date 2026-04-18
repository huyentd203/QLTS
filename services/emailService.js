const transporter = require("../config/mailConfig");

exports.sendVerifyEmail = async (email, token) => {
  const verifyLink = `http://localhost:3000/auth/verify?token=${token}`;

  await transporter.sendMail({
    from: `"EV Charging System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Xác thực tài khoản",
    html: `
        <h2>Xác thực tài khoản</h2>
        <p>Nhấn vào link để kích hoạt:</p>
        <a href="${verifyLink}">${verifyLink}</a>
    `,
  });
};

exports.sendResetPasswordEmail = async (email, token) => {
  const link = `http://localhost:3000/auth/reset-password?token=${token}`;

  await transporter.sendMail({
    from: `"EV Charging System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Đặt lại mật khẩu",
    html: `
      <h2>Đặt lại mật khẩu</h2>
      <p>Nhấn vào link bên dưới để đặt lại mật khẩu:</p>
      <a href="${link}">${link}</a>
      <p>Link sẽ hết hạn sau 15 phút.</p>
    `,
  });
};

exports.sendStationSuccessEmail = async (email, stationName) => {
  await transporter.sendMail({
    from: `"EV Charging System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Đăng ký trạm sạc thành công",
    html: `
        <h2>Đăng ký trạm sạc thành công</h2>
        <p>Trạm sạc <b>${stationName}</b> đã được gửi để xét duyệt.</p>
    `,
  });
};
