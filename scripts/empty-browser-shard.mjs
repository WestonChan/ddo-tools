export default class EmptyBrowserShardReporter {
  printsToStdio() {
    return false
  }

  onBegin(config, suite) {
    this.hasTests = suite.allTests().length > 0
  }

  onEnd({ status }) {
    if (status === 'passed' && !this.hasTests) {
      console.error(
        'No tests matched the filters in this shard. Use --pass-with-no-tests to allow an empty run.',
      )
      return { status: 'failed' }
    }
  }
}
