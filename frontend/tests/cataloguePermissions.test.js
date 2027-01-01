import { test } from "node:test";
import assert from "node:assert/strict";
import { canManageCatalogue } from "../src/api/cataloguePermissions.js";

test("catalogue management is shown only for current staff roles", () => {
    assert.equal(canManageCatalogue("ADMIN"), true);
    assert.equal(canManageCatalogue("STORE_MANAGER"), true);
    for (const role of ["CUSTOMER", "admin", "ROLE_ADMIN", "", null, undefined]) {
        assert.equal(canManageCatalogue(role), false);
    }
});
