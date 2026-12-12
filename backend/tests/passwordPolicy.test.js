const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const { isPasswordValid } = require('../utils/passwordPolicy');

test('passwords require at least eight characters with a letter and a number', () => {
  for (const password of ['Abc12345', 'Abcdef1!']) {
    assert.equal(isPasswordValid(password), true);
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password
    });
    assert.equal(user.validateSync(), undefined);
  }

  for (const password of ['Abc1234', 'abcdefgh', '12345678']) {
    assert.equal(isPasswordValid(password), false);
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password
    });
    assert.ok(user.validateSync().errors.password);
  }
});
