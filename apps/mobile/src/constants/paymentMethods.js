export const PAYMENT_METHODS = [
  {
    id: 'cod',
    label: 'Thanh toán khi nhận hàng (COD)',
    subtitle: 'Trả tiền mặt trực tiếp cho tài xế khi nhận món',
    icon: 'cash-outline',
    demoOnly: false,
  },
  {
    id: 'card',
    label: 'Thẻ tín dụng / Ghi nợ',
    subtitle: 'Giao diện mẫu · Chưa hỗ trợ thanh toán online thật',
    icon: 'card-outline',
    demoOnly: true,
  },
  {
    id: 'ewallet',
    label: 'Ví điện tử (MoMo / ZaloPay)',
    subtitle: 'Giao diện mẫu · Chưa hỗ trợ thanh toán online thật',
    icon: 'wallet-outline',
    demoOnly: true,
  },
];
