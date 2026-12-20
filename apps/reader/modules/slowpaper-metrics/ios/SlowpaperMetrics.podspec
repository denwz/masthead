Pod::Spec.new do |s|
  s.name           = 'SlowpaperMetrics'
  s.version        = '1.0.0'
  s.summary        = 'Keeps MetricKit payloads on the phone for the TestFlight diagnostics screen (spec 005).'
  s.author         = 'Slowpaper'
  s.homepage       = 'https://github.com/denwz/masthead'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'MetricKit'
  s.source_files   = '**/*.swift'
end
