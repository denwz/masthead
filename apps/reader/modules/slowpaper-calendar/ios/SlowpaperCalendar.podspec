Pod::Spec.new do |s|
  s.name           = 'SlowpaperCalendar'
  s.version        = '1.0.0'
  s.summary        = 'Reads the times and titles of one day from the phone\'s calendars (spec 021). It never writes.'
  s.author         = 'Slowpaper'
  s.homepage       = 'https://github.com/denwz/masthead'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'EventKit'
  s.source_files   = '**/*.swift'
end
