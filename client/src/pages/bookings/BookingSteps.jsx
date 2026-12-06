// TV4
// Thanh các bước phía trên trang
import { BOOKING_STEPS } from "./bookingUtils";

function BookingSteps({ current }) {
  return (
    <ol className="tv4-steps">
      {BOOKING_STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < current ? "done" : number === current ? "active" : "";
        return (
          <li key={label} className={`tv4-step ${state}`}>
            <span className="tv4-step-dot">{number < current ? "✓" : number}</span>
            <span className="tv4-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default BookingSteps;
