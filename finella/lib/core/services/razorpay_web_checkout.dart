import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

/// Result of a Razorpay Checkout run in the browser.
typedef WebCheckoutOutcome = ({
  String? orderId,
  String? paymentId,
  String? signature,
  String? error,
  bool cancelled,
});

/// Binding to `Razorpay` from checkout.js (loaded in web/index.html).
@JS('Razorpay')
extension type _RazorpayJs._(JSObject _) implements JSObject {
  external factory _RazorpayJs(JSObject options);
  external void on(JSString event, JSFunction handler);
  external void open();
}

/// Opens Razorpay Checkout in the page and resolves when the user pays, the
/// payment fails, or the dialog is closed.
Future<WebCheckoutOutcome> runWebCheckout({
  required Map<String, Object?> options,
}) {
  final completer = Completer<WebCheckoutOutcome>();

  void finish(WebCheckoutOutcome outcome) {
    if (!completer.isCompleted) completer.complete(outcome);
  }

  final opts = options.jsify()! as JSObject;

  // Payment succeeded: the server verifies the signature next.
  opts.setProperty(
    'handler'.toJS,
    ((JSObject response) {
      finish((
        orderId: response
            .getProperty<JSString?>('razorpay_order_id'.toJS)
            ?.toDart,
        paymentId: response
            .getProperty<JSString?>('razorpay_payment_id'.toJS)
            ?.toDart,
        signature: response
            .getProperty<JSString?>('razorpay_signature'.toJS)
            ?.toDart,
        error: null,
        cancelled: false,
      ));
    }).toJS,
  );

  // Dialog closed without paying.
  final modal = JSObject();
  modal.setProperty(
    'ondismiss'.toJS,
    (() {
      finish((
        orderId: null,
        paymentId: null,
        signature: null,
        error: null,
        cancelled: true,
      ));
    }).toJS,
  );
  opts.setProperty('modal'.toJS, modal);

  final checkout = _RazorpayJs(opts);
  checkout.on(
    'payment.failed'.toJS,
    ((JSObject response) {
      final error = response.getProperty<JSObject?>('error'.toJS);
      final description =
          error?.getProperty<JSString?>('description'.toJS)?.toDart;
      finish((
        orderId: null,
        paymentId: null,
        signature: null,
        error: description ?? 'Payment failed.',
        cancelled: false,
      ));
    }).toJS,
  );
  checkout.open();

  return completer.future;
}
