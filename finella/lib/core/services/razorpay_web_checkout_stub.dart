/// Result of a Razorpay Checkout run in the browser.
typedef WebCheckoutOutcome = ({
  String? orderId,
  String? paymentId,
  String? signature,
  String? error,
  bool cancelled,
});

/// Native stub. Phones use the razorpay_flutter SDK instead.
Future<WebCheckoutOutcome> runWebCheckout({
  required Map<String, Object?> options,
}) =>
    throw UnsupportedError('Web checkout runs only in the browser.');
