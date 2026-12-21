import { Routes, Route, BrowserRouter } from "react-router-dom";
import KycForm from "./pages/KycForm";
import BookingConfirmationForm from "./pages/BookingConfirmationForm";
import Unauthorized from "./pages/Unauthorized";
import InvoicePaymentForm from "./pages/InvoicePaymentForm";
import DeliveryRequestForm from "./pages/DeliveryRequestPage";
import StoragePurchaseForm from "./pages/StoragePurchaseForm";
import DropOffRequestForm from "./pages/DropOffForm";
import { ToastContainer } from "react-toastify";
import NotFound from "./pages/NotFound";
import SignDocuments from "./pages/SignDocuments";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="rgsl/:zohoId/:formId"
          element={<KycForm brandKey="rgsl" />}
        />
        <Route
          path="messiah-freight/:zohoId/:formId"
          element={<KycForm brandKey="mf" />}
        />
        <Route
          path="cas/:zohoId/:formId"
          element={<KycForm brandKey="cas" />}
        />
        <Route
          path="booking-confirmation/:formId/:type"
          element={<BookingConfirmationForm />}
        />
        <Route path="sign/:token" element={<SignDocuments />} />
        <Route
          path="/invoice-payment/:invoiceId"
          element={<InvoicePaymentForm />}
        />
        <Route
          path="/request-delivery/:itemRef"
          element={<DeliveryRequestForm />}
        />
        <Route
          path="/purchase-storage/:itemRef"
          element={<StoragePurchaseForm />}
        />
        <Route
          path="/drop-off-request/:itemRef"
          element={<DropOffRequestForm />}
        />
        <Route path="unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <ToastContainer stacked position="bottom-right" theme="dark" />
    </BrowserRouter>
  );
}