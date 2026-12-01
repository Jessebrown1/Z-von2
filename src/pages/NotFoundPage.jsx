import { Button } from '../components/UI';
import './CartPage.css';

export default function NotFoundPage() {
  return (
    <div className="cart-page cart-page--empty">
      <h1 className="serif">Page Not Found</h1>
      <p>This page doesn't exist, or it sold out of existence.</p>
      <Button to="/collection" variant="solid">
        Explore the Collection
      </Button>
    </div>
  );
}
