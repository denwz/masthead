Pod::Spec.new do |s|
  s.name           = 'SlowpaperNotifications'
  s.version        = '1.0.0'
  s.summary        = 'Sets a notification for a time on the phone\'s clock, in whatever timezone the phone is then (spec 011).'
  s.author         = 'Slowpaper'
  s.homepage       = 'https://github.com/denwz/masthead'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'UserNotifications'
  s.source_files   = '**/*.swift'
end
