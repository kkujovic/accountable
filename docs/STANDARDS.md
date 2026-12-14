# Coding Guidelines

Follow these guidelines when writing, editing, or reviewing code in this project. When an existing file uses a different convention, match that file's style and mention the difference instead of reformatting unrelated code.

---

## 1. Naming Conventions

Names should say what something is or does, so that a reader doesn't need a comment to understand it.

| Element | Convention | Good | Avoid |
|---|---|---|---|
| Classes / types | PascalCase, nouns | `InvoiceGenerator`, `UserAccount` | `InvoiceMgr`, `Data`, `Helper` |
| Interfaces | PascalCase, describe capability | `PaymentProcessor`, `Readable` | `IThing`, `PaymentInterface` (unless the language requires a prefix) |
| Methods / functions | camelCase (or snake_case in Python), verbs | `calculateTotal()`, `send_reminder_email()` | `doStuff()`, `process()`, `handle()` |
| Booleans | Prefix with `is`, `has`, `can`, `should` | `isActive`, `hasPermission`, `canRetry` | `active`, `flag`, `status` |
| Variables | Descriptive nouns, full words | `orderCount`, `customerEmail` | `oc`, `x`, `tmp`, `data2` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_ATTEMPTS`, `DEFAULT_TIMEOUT_MS` | `max`, `TIMEOUT` (missing unit) |
| Collections | Plural nouns | `users`, `pendingOrders` | `userList`, `userArray` |
| Files | Match the main export, using the language's convention | `invoice_generator.py`, `InvoiceGenerator.ts` | `utils2.js`, `misc.py` |
| Test methods | Describe the behavior and the expected result | `returnsZeroWhenCartIsEmpty`, `test_rejects_expired_token` | `test1`, `testCalculate` |

**Rules:**
- Use full words. Only use abbreviations that are universally understood, like `id`, `url`, `html`, and `max`.
- Include units when they aren't obvious: `timeoutSeconds`, `fileSizeBytes`, `priceCents`.
- Single-letter names are okay only for trivial loop indexes (`i`, `j`) or short lambdas.
- Avoid vague names such as `Manager`, `Helper`, `Util`, `Data`, `Info`, and `Processor` unless the name really describes the role.
- Use the same name for the same concept everywhere. Don't call it `customer` in one place and `client` or `user` in another.

---

## 2. Delete Unused Code: Don't Comment It Out

- **Delete** dead code, unused functions, unused imports, unused variables, and obsolete branches.
- **Never** leave blocks of commented-out code. Version control keeps the history, so the old code can always be recovered.
- When you replace an implementation, remove the old one entirely. Don't keep it around "just in case."
- Remove debugging leftovers (`console.log`, `print`, temporary flags) before finishing.
- If code is temporarily disabled for a real reason, use a feature flag or config setting and add a short comment explaining why and when it can be removed.

```python
# Avoid
def calculate_total(items):
    # total = 0
    # for item in items:
    #     total += item.price
    # return total
    return sum(item.price for item in items)

# Prefer
def calculate_total(items):
    return sum(item.price for item in items)
```

---

## 3. Short Methods with a Single Purpose

- Each method should do **one thing**, and its name should describe that thing completely.
- If you need "and" to describe a method (`validateAndSaveUser`), split it.
- Aim for methods that fit on one screen. A method that grows past about 20 to 30 lines is usually a sign to extract a step.
- Keep one level of abstraction per method. High-level methods should read like a list of steps, and the details should live in the methods they call.
- Prefer early returns and guard clauses over deep nesting. Keep nesting to two or three levels at most.
- Limit parameters. More than three or four parameters usually means they belong together in an object.
- Avoid boolean flag parameters that switch behavior (`render(true)`). Write two clearly named methods instead.

```typescript
// Avoid
function processOrder(order: Order) {
  if (order.items.length > 0) {
    if (order.customer.isVerified) {
      // 40 lines of validation, pricing, saving, emailing...
    }
  }
}

// Prefer
function processOrder(order: Order) {
  if (!canBeProcessed(order)) return;

  const pricedOrder = applyPricing(order);
  saveOrder(pricedOrder);
  sendConfirmation(pricedOrder);
}
```

---

## 4. Readable, Self-Explanatory Code (Few Comments Needed)

The code should explain **what** it does. Comments are for explaining **why**.

- Before writing a comment, try to make it unnecessary: rename a variable, extract a well-named method, or introduce a named constant.
- Replace magic numbers and strings with named constants.
- Use explaining variables for complex conditions.
- **Do** comment on things the code can't express: business reasons, non-obvious constraints, workarounds for external bugs (with a link if possible), and performance tradeoffs.
- **Don't** write comments that repeat the code (`// increment counter`), journal comments (`// changed by X on date`), or comments that have become outdated. A wrong comment is worse than no comment.
- Public APIs may have brief doc comments describing the contract (inputs, outputs, errors). Don't document obvious getters or setters.

```javascript
// Avoid
// check if user can get discount
if (user.orders.length > 5 && user.createdAt < Date.now() - 31536000000) { ... }

// Prefer
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const isLoyalCustomer =
  user.orders.length > MIN_ORDERS_FOR_LOYALTY &&
  user.createdAt < Date.now() - ONE_YEAR_MS;

if (isLoyalCustomer) { ... }
```

```python
# Good comment: explains WHY
# The payment provider rejects amounts with more than 2 decimal places,
# even for currencies that support 3.
amount = round(amount, 2)
```

---

## 5. Don't Create Abstractions Before They're Needed

Build for the requirements you have now, not for ones you imagine having later (YAGNI).

- Don't create an interface, base class, factory, or strategy when there is only **one** implementation and no concrete second one planned.
- Follow the **rule of three**: duplication in two places is acceptable. Extract a shared abstraction once a third case appears and the pattern is clear.
- Prefer a little duplication over the wrong abstraction. A premature abstraction is harder to undo than duplicated code is to merge.
- Don't add configuration options, extension points, generic type parameters, or plugin systems "for flexibility" unless a current requirement needs them.
- Avoid wrapper classes or layers that only pass calls through without adding behavior.
- Start with plain functions and simple data structures. Introduce classes and patterns when the code actually calls for them.
- When an abstraction does become necessary, refactor toward it then. Small, well-tested code makes that easy.

```java
// Avoid: one implementation, hypothetical future
interface NotificationSender { void send(String msg); }
class NotificationSenderFactory { ... }
class EmailNotificationSender implements NotificationSender { ... }

// Prefer, until a second sender actually exists
class EmailSender {
    void send(String message) { ... }
}
```

---

## 6. Don't Write Brittle Tests

Tests should fail when **behavior** breaks, not when implementation details change. A refactor that keeps behavior the same should not break tests.

- **Test behavior through public interfaces.** Don't test private methods directly, and don't reach into internal state.
- **Assert on outcomes, not on steps.** Check returned values and observable side effects, not which internal methods were called or in what order.
- **Mock only at system boundaries** such as network, database, file system, clock, randomness, and third-party services. Don't mock your own internal classes just to isolate them.
- **Avoid over-specified assertions.** Don't compare entire large objects, full HTML output, or exact error message strings when only one field or the error type matters. Use snapshot tests sparingly and keep snapshots small.
- **No dependence on timing, ordering, or environment.** Inject or freeze the clock, seed randomness, don't rely on the order of hash maps or sets, and never use `sleep` to wait for async work.
- **Keep tests independent.** Each test sets up its own data and doesn't rely on other tests running first or on shared mutable state.
- **Keep each test focused.** Test one behavior per test, with a name that describes it (see the naming section). Use a clear Arrange / Act / Assert structure.
- **Use builders or factories for test data** so that adding a new required field doesn't break dozens of tests.
- **Readable tests beat clever tests.** Some duplication in tests is fine if it makes each test easy to understand on its own.

```python
# Brittle: tied to implementation details
def test_place_order():
    repo = Mock()
    service = OrderService(repo)
    service.place_order(cart)
    repo._validate.assert_called_once()
    repo.save.assert_called_once_with(Order(id=1, items=[...], total=59.98, status="NEW", created_at=...))

# Robust: tests observable behavior
def test_placing_order_saves_it_with_new_status():
    repo = InMemoryOrderRepository()
    service = OrderService(repo)

    order = service.place_order(cart_with_items(2))

    saved = repo.find(order.id)
    assert saved.status == "NEW"
    assert saved.total == order.total
```

---

## Quick Checklist

Before finishing any change, confirm that:
- [ ] Names clearly describe purpose, with no vague or abbreviated names.
- [ ] No commented-out code, unused imports, or debugging leftovers remain.
- [ ] Each method does one thing and is short enough to read at a glance.
- [ ] The code reads clearly without comments, and any comments explain *why*.
- [ ] No new interface, layer, or pattern was added without a current need.
- [ ] Tests check behavior through public interfaces and would survive a refactor.