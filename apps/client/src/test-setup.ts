// Runs before every client test: no test starts with the language another one left saved (B-058).
beforeEach(() => {
  localStorage.removeItem('grover.lang');
});
