import express from "express";
import dotenv from "dotenv";
import braintree from "braintree";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Braintree Sandbox
const gateway = new braintree.BraintreeGateway({
  environment: braintree.Environment.Sandbox,
  merchantId: process.env.BT_MERCHANT_ID,
  publicKey: process.env.BT_PUBLIC_KEY,
  privateKey: process.env.BT_PRIVATE_KEY,
});

// Serve static files
app.use(express.static(path.join(__dirname, "public")));

// Health check
app.get("/health", (req, res) => res.send("ok"));

// Generate client token
app.get("/client_token", async (req, res) => {
  try {
    const response = await gateway.clientToken.generate({});
    res.json({ clientToken: response.clientToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate client token" });
  }
});

// Create transaction
app.post("/checkout", async (req, res) => {
  const { paymentMethodNonce, amount } = req.body;

  if (!paymentMethodNonce) {
    return res.status(400).json({ error: "Missing paymentMethodNonce" });
  }

  try {
    const result = await gateway.transaction.sale({
      amount: amount || "10.00",
      paymentMethodNonce,
      options: { submitForSettlement: true },
    });

    if (result.success) {
      return res.json({
        ok: true,
        transactionId: result.transaction.id,
        status: result.transaction.status,
      });
    }

    res.status(402).json({
      ok: false,
      message: result.message,
      transaction: result.transaction,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Checkout failed" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on ${port}`));
